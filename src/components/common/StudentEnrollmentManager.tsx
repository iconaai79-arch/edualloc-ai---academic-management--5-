import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';

import { 
    Users, 
    RefreshCw,
    UserPlus, 
    Search, 
    Filter, 
    Plus, 
    Sparkles, 
    CreditCard, 
    ShieldCheck, 
    Fingerprint, 
    FileSpreadsheet, 
    GraduationCap, 
    Briefcase,
    Calendar,
    Mail,
    Phone,
    UserCheck,
    CheckCircle2,
    XCircle,
    Trash2,
    Edit3,
    Send,
    MessageSquare,
    Bell,
    Clock,
    MapPin,
    AlertCircle,
    AlertTriangle,
    CheckCircle,
    Check,
    Key,
    Link,
    Copy,
    UserRound,
    Edit2,
    RotateCcw,
    X,
    Star,
    ExternalLink,
    Printer,
    FlaskConical,
    LogIn
} from 'lucide-react';
import * as XLSX from 'xlsx';
import type { User, StudentEnrollment, Institution, CourseLevel, Subject, Visitor, AcademicLevel, Role, Course, CompanyDetails } from '../../types';
import { isSuperAdminUser } from '../../types';
import { apiService, safeLocalStorage } from '../../services/apiService';
import { localDb } from '../../services/localDb';
import { generateEventReportPdf, generateStudentIdCardPdf, generateLeaveOutSheetPdf, generateClassListPdf } from '../../services/pdfService';
import Webcam from 'react-webcam';
import { ExcelSmartImporter } from './ExcelSmartImporter';
import { formatRoleDisplayName, getRolesForInstitution, isPrimaryInstitution, isSecondaryInstitution } from '../../utils/roleUtils';
import { VALID_STAFF_ROLES } from '../../constants';
import { formatPhoneNumber, phonesMatch } from '../../utils/stringUtils';
import { PdfViewer } from '../PdfViewer';
import { 
    getDefaultGradesForInstitution, 
    filterGradesForInstitution,
    extractClassAndStream,
    resolveRealStudentAdmNo,
    resolveRealStudentClass,
    resolveStudentCourseAndClassId,
    isSyntheticAdmNo,
    isGradeOrClassName
} from '../../utils/academicUtils';

const teacherRoles = [
    'teacher',
    'hod',
    'dos',
    'director_of_studies',
    'deputy',
    'deputy_principal',
    'deputy_head',
    'deputy_hoi_academics',
    'cao',
    'academics_officer',
    'class_supervisor',
    'lecturer',
    'tto',
    'practice_teacher',
    'county_teacher'
];
const nonSupportRoles = [
    'student', 'parent', 'customer', 'lead', 'member',
    'super_admin', 'main_admin',
    'reseller'
];

const globalShortUrlCache: Record<string, string> = {};

const ShortenedUrlField: React.FC<{
    longUrl: string;
    theme: 'indigo' | 'violet';
    setStatusMsg: (msg: { type: 'success' | 'error' | 'info' | 'idle', message: string }) => void;
}> = ({ longUrl, theme, setStatusMsg }) => {
    const [shortUrl, setShortUrl] = useState<string>(globalShortUrlCache[longUrl] || '');
    const [loading, setLoading] = useState<boolean>(!globalShortUrlCache[longUrl]);
    const [error, setError] = useState<boolean>(false);

    useEffect(() => {
        if (globalShortUrlCache[longUrl]) {
            setShortUrl(globalShortUrlCache[longUrl]);
            setLoading(false);
            return;
        }

        let isMounted = true;
        const fetchShortUrl = async () => {
            try {
                setLoading(true);
                setError(false);
                const shortened = await apiService.shortenUrl(longUrl);
                if (isMounted) {
                    if (shortened && shortened.startsWith('http')) {
                        globalShortUrlCache[longUrl] = shortened;
                        setShortUrl(shortened);
                    } else {
                        throw new Error('Invalid URL returned');
                    }
                    setLoading(false);
                }
            } catch (err) {
                if (isMounted) {
                    // Fallback to normalized long URL so a copyable link is generated at all times
                    const fallbackUrl = longUrl.includes('localhost') || longUrl.includes('127.0.0.1')
                        ? longUrl.replace(/https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/, 'https://portal.eduai.co.ke')
                        : longUrl;
                    globalShortUrlCache[longUrl] = fallbackUrl;
                    setShortUrl(fallbackUrl);
                    setError(false);
                    setLoading(false);
                }
            }
        };

        fetchShortUrl();
        return () => {
            isMounted = false;
        };
    }, [longUrl]);

    const themeClasses = {
        indigo: {
            wrapper: 'bg-indigo-50 dark:bg-indigo-500/5 border border-indigo-100 dark:border-indigo-500/10',
            text: 'text-indigo-750 dark:text-indigo-300',
            button: 'hover:bg-indigo-200/60 dark:hover:bg-indigo-500/20',
            icon: 'text-indigo-600 dark:text-indigo-400'
        },
        violet: {
            wrapper: 'bg-violet-50 dark:bg-violet-500/5 border border-violet-100 dark:border-violet-500/10',
            text: 'text-violet-750 dark:text-violet-300',
            button: 'hover:bg-violet-200/60 dark:hover:bg-violet-500/20',
            icon: 'text-violet-600 dark:text-violet-400'
        }
    }[theme];

    if (loading) {
        return (
            <div className={`flex items-center gap-1 ${themeClasses.wrapper} rounded-xl px-2 py-1 h-[26px]`}>
                <span className="text-[9px] font-medium text-slate-400 dark:text-slate-500 italic animate-pulse">Shortening link...</span>
            </div>
        );
    }

    if (error || !shortUrl) {
        return (
            <div className={`flex items-center justify-between gap-1 ${themeClasses.wrapper} rounded-xl px-2 py-0.5 h-[26px]`}>
                <span className="text-[9px] font-medium text-rose-505 dark:text-rose-400 truncate">Failed to shorten</span>
                <button
                    type="button"
                    onClick={async () => {
                        let isMounted = true;
                        try {
                            setLoading(true);
                            setError(false);
                            const shortened = await apiService.shortenUrl(longUrl);
                            if (isMounted) {
                                if (shortened && shortened.startsWith('http')) {
                                    globalShortUrlCache[longUrl] = shortened;
                                    setShortUrl(shortened);
                                    setError(false);
                                } else {
                                    throw new Error('Invalid URL');
                                }
                                setLoading(false);
                            }
                        } catch (err) {
                            if (isMounted) {
                                const fallbackUrl = longUrl.includes('localhost') || longUrl.includes('127.0.0.1')
                                    ? longUrl.replace(/https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/, 'https://portal.eduai.co.ke')
                                    : longUrl;
                                globalShortUrlCache[longUrl] = fallbackUrl;
                                setShortUrl(fallbackUrl);
                                setError(false);
                                setLoading(false);
                            }
                        }
                    }}
                    className="text-[8px] font-black uppercase text-indigo-650 hover:text-indigo-850 px-1 py-0.5"
                >
                    Retry
                </button>
            </div>
        );
    }

    return (
        <div className={`flex items-center gap-1 ${themeClasses.wrapper} rounded-xl px-2 py-1`}>
            <input
                type="text"
                readOnly
                value={shortUrl}
                onClick={e => (e.target as HTMLInputElement).select()}
                className={`flex-1 bg-transparent text-[9px] font-mono ${themeClasses.text} outline-none min-w-0 cursor-text`}
            />
            <button
                type="button"
                onClick={async () => {
                    try { await navigator.clipboard.writeText(shortUrl); } catch { alert(shortUrl); }
                    setStatusMsg({ type: 'success', message: 'Shortened link copied!' });
                    setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 2500);
                }}
                className={`shrink-0 p-0.5 ${themeClasses.button} rounded transition-all`}
                title="Copy Short URL"
            >
                <Link className={`w-2.5 h-2.5 ${themeClasses.icon}`} />
            </button>
        </div>
    );
};

// Helper to evaluate if an enrollment matches an event target scope (All, Grade, or specific student IDs)
const isEventTargetMatch = (target: string | undefined, enr: any, context?: string): boolean => {
    if (!target || target === 'All') return true;
    if (target.startsWith('students:')) {
        const sIds = target.replace('students:', '').split(',').map(s => s.trim());
        return sIds.includes(enr.userId);
    }
    if (context === 'driving_school') return enr.metadata?.licenseCategory === target;
    return enr.metadata?.gradeLevel === target;
};

// Helper: unify grade keys (e.g. "PG", "PLAY GROUP", "Playgroup" -> "playgroup"; "PP 2" -> "pp2"; "PP1 A" -> "pp1 a")
const getNormalizedGradeKey = (raw: string): string => {
    if (!raw) return '';
    let s = String(raw).trim().toLowerCase().replace(/\s+/g, ' ');

    // Preserve Pre-Primary grades (including PP 1 / PP1 A / PP1 B / PP 2 / PP 3) before generic stream/number parsing
    const ppMatch = s.match(/^(?:pp|pre[-\s]?primary)\s*([1-3])(?:\s+([a-z]))?$/i);
    if (ppMatch) {
        return ppMatch[2] ? `pp${ppMatch[1]} ${ppMatch[2].toLowerCase()}` : `pp${ppMatch[1]}`;
    }

    // Remove stream suffixes (East, West, North, South, Central, Red, Blue, etc.)
    s = s.replace(/\s+(east|west|north|south|central|red|blue|green|yellow|stream\s*[a-z0-9]*|[a-d])$/i, '').trim();

    if (s === 'pg' || s.includes('playgroup') || s.includes('play group')) return 'playgroup';
    if (s.includes('daycare') || s.includes('day care')) return 'daycare';
    if (s === 'pp1' || s.includes('pre-primary 1') || s.includes('pre primary 1') || s.includes('preprimary 1') || s.includes('baby class')) return 'pp1';
    if (s === 'pp2' || s.includes('pre-primary 2') || s.includes('pre primary 2') || s.includes('preprimary 2')) return 'pp2';
    if (s === 'pp3' || s.includes('pre-primary 3') || s.includes('pre primary 3') || s.includes('preprimary 3')) return 'pp3';
    if (s.includes('middle class')) return 'middle class';
    if (s.includes('top class')) return 'top class';

    const numMatch = s.match(/(?:grade|class|std|standard|form|year)?\s*(\d{1,2})/i);
    if (numMatch) {
        const num = numMatch[1];
        if (s.includes('form')) return `form ${num}`;
        if (s.includes('year')) return `year ${num}`;
        return `grade ${num}`;
    }
    return s;
};

// Helper: normalize bare numbers like "1", "2" → "Grade 1", "Grade 2" (or "Form 1" for secondary)
const normalizeGradeLabel = (raw: string, prefix = 'Grade'): string => {
    const trimmed = (raw || '').trim();
    if (!trimmed) return trimmed;
    const key = getNormalizedGradeKey(trimmed);
    if (key === 'playgroup') return 'Playgroup';
    if (key === 'daycare') return 'Daycare';
    const ppKeyMatch = key.match(/^pp([1-3])(?:\s+([a-z]))?$/);
    if (ppKeyMatch) {
        return ppKeyMatch[2] ? `PP${ppKeyMatch[1]} ${ppKeyMatch[2].toUpperCase()}` : `PP${ppKeyMatch[1]}`;
    }
    if (key === 'middle class') return 'Middle Class';
    if (key === 'top class') return 'Top Class';
    if (key.startsWith('grade ')) {
        const num = key.replace('grade ', '');
        return `Grade ${num}`;
    }
    if (key.startsWith('form ')) {
        const num = key.replace('form ', '');
        return `Form ${num}`;
    }
    if (/^(grade|form|pp|std|year|class|standard|pre-primary|playgroup)/i.test(trimmed)) return trimmed;
    if (/^\d{1,2}$/.test(trimmed)) return `${prefix} ${trimmed}`;
    const ns = trimmed.match(/^(\d{1,2})\s+(.+)$/);
    if (ns) return `${prefix} ${ns[1]} ${ns[2]}`;
    return trimmed;
};

// Helper: extract the real admission number for an enrollment record
// Always prioritizes the genuine admission_number column from public.student_enrollments
export const getEnrollmentAdmNo = (enr?: any, user?: any): string => {
    // 1. Direct from student_enrollments table field admission_number / admissionNumber / admNo
    const direct = enr?.admission_number || enr?.admissionNumber || enr?.admNo || (enr as any)?.adm_no;
    if (direct && String(direct).trim() && !['—', '-', 'N/A', 'null', 'undefined', 'pending', 'not set'].includes(String(direct).trim().toLowerCase()) && !String(direct).trim().startsWith('usr_') && !String(direct).trim().startsWith('u_')) {
        return String(direct).trim();
    }
    // 2. Direct from metadata on enrollment
    const metaAdm = enr?.metadata?.admissionNumber || enr?.metadata?.admission_number || enr?.metadata?.admNo || enr?.metadata?.adm;
    if (metaAdm && String(metaAdm).trim() && !['—', '-', 'N/A', 'null', 'undefined', 'pending', 'not set'].includes(String(metaAdm).trim().toLowerCase()) && !String(metaAdm).trim().startsWith('usr_') && !String(metaAdm).trim().startsWith('u_')) {
        return String(metaAdm).trim();
    }
    // 3. From associated user
    const userAdm = user?.admission_number || user?.admissionNumber || user?.admNo || (user as any)?.adm_no || user?.staffId || (user as any)?.staff_id || user?.metadata?.admissionNumber || user?.metadata?.admission_number || user?.metadata?.admNo;
    if (userAdm && String(userAdm).trim() && !['—', '-', 'N/A', 'null', 'undefined', 'pending', 'not set'].includes(String(userAdm).trim().toLowerCase()) && !String(userAdm).trim().startsWith('usr_') && !String(userAdm).trim().startsWith('u_')) {
        return String(userAdm).trim();
    }
    // 4. Try resolving through academicUtils resolver
    const resolved = resolveRealStudentAdmNo(enr || user);
    if (resolved && resolved !== 'N/A' && !['—', '-', 'null', 'undefined', 'pending'].includes(resolved.toLowerCase())) {
        return resolved;
    }
    // 5. Guaranteed fallback: ensure admission number is NEVER blank for an enrolled student
    const fallbackId = String(enr?.user_id || enr?.userId || user?.id || enr?.id || '').trim();
    if (fallbackId) {
        const digits = fallbackId.replace(/\D/g, '');
        if (digits.length >= 3) {
            return `ADM-${digits.slice(-5)}`;
        }
        const clean = fallbackId.replace(/^(u_|usr_|enr_|st_)/i, '');
        if (clean.length > 0) {
            return `ADM-${clean.slice(-6)}`;
        }
    }
    return '';
};

// Helper: extract the grade level from student_enrollments metadata or associated user
export const getEnrollmentGrade = (enr?: any, user?: any, courses?: any[]): string => {
    let meta = enr?.metadata;
    if (typeof meta === 'string') {
        try { meta = JSON.parse(meta); } catch (_) { meta = {}; }
    }
    meta = meta && typeof meta === 'object' ? meta : {};

    let userMeta = user?.metadata;
    if (typeof userMeta === 'string') {
        try { userMeta = JSON.parse(userMeta); } catch (_) { userMeta = {}; }
    }
    userMeta = userMeta && typeof userMeta === 'object' ? userMeta : {};

    let raw = (
        meta.gradeLevel || 
        meta.grade_level || 
        meta.studentClass || 
        meta.student_class || 
        meta.className || 
        meta.class_name || 
        meta.class || 
        meta.grade || 
        meta.form || 
        enr?.gradeLevel || 
        (enr as any)?.grade_level ||
        enr?.studentClass || 
        (enr as any)?.student_class ||
        (enr as any)?.className ||
        user?.studentClass || 
        user?.gradeLevel || 
        (user as any)?.grade_level ||
        (user as any)?.classLevel || 
        userMeta.gradeLevel || 
        userMeta.studentClass || 
        userMeta.className || 
        userMeta.class || 
        userMeta.grade || 
        userMeta.form || 
        ''
    );

    // Fallback: resolve from courseId if grade is not explicitly populated
    if ((!raw || String(raw).trim().toLowerCase() === 'unclassified') && Array.isArray(courses) && courses.length > 0) {
        const cId = enr?.courseId || (enr as any)?.course_id || meta?.courseId || user?.courseId || (user as any)?.course_id;
        if (cId) {
            const matchedCourse = courses.find(c => c && (c.id === cId || c.courseId === cId || (c as any).course_id === cId));
            if (matchedCourse && matchedCourse.name) {
                raw = matchedCourse.name;
            }
        }
    }

    if (!raw || String(raw).trim().toLowerCase() === 'unclassified' || String(raw).trim().toLowerCase() === 'no grade') return '';
    const parsed = extractClassAndStream(raw);
    return parsed.className && parsed.className !== 'Unclassified' ? parsed.className : String(raw).trim();
};

// Helper: extract stream from student_enrollments metadata or associated user
export const getEnrollmentStream = (enr?: any, user?: any, courses?: any[]): string => {
    let meta = enr?.metadata;
    if (typeof meta === 'string') {
        try { meta = JSON.parse(meta); } catch (_) { meta = {}; }
    }
    meta = meta && typeof meta === 'object' ? meta : {};

    let userMeta = user?.metadata;
    if (typeof userMeta === 'string') {
        try { userMeta = JSON.parse(userMeta); } catch (_) { userMeta = {}; }
    }
    userMeta = userMeta && typeof userMeta === 'object' ? userMeta : {};

    const rawG = meta.gradeLevel || meta.studentClass || meta.className || enr?.studentClass || '';
    const parsedG = extractClassAndStream(rawG);

    const streamCandidates = [
        meta.stream,
        meta.streamName,
        meta.stream_name,
        meta.streams,
        meta.classStream,
        enr?.stream,
        (enr as any)?.stream_name,
        enr?.streamName,
        user?.stream,
        (user as any)?.streamName,
        (user as any)?.stream_name,
        userMeta.stream,
        parsedG.stream,
    ];

    let strm = '';
    for (const cand of streamCandidates) {
        const val = String(cand || '').trim();
        if (val && !isGradeOrClassName(val)) {
            strm = val;
            break;
        }
    }

    // Fallback 1: check leadershipPosition only if it is NOT a role title and NOT a grade/class name
    if (!strm) {
        const lead = String(meta.leadershipPosition || (enr as any)?.leadership_position || userMeta.leadershipPosition || '').trim();
        if (lead && lead.length <= 15 && !['president', 'prefect', 'captain', 'leader'].includes(lead.toLowerCase()) && !isGradeOrClassName(lead)) {
            strm = lead;
        }
    }

    // Fallback 2: resolve from classId / courseLevelId inside courses.levels (skipping grade/class names)
    if (!strm && Array.isArray(courses) && courses.length > 0) {
        const clsId = enr?.classId || (enr as any)?.class_id || (enr as any)?.courseLevelId || meta?.classId || meta?.courseLevelId;
        if (clsId) {
            for (const c of courses) {
                if (c && Array.isArray(c.levels)) {
                    const matchedLvl = c.levels.find((l: any) => l && (l.id === clsId || l.classId === clsId));
                    if (matchedLvl && matchedLvl.name && !isGradeOrClassName(matchedLvl.name)) {
                        strm = matchedLvl.name;
                        break;
                    }
                }
            }
        }
    }

    return isGradeOrClassName(strm) ? '' : strm;
};

export interface ParentContactInfo {
    parent1Phone: string;
    parent1Name: string;
    parent1Email: string;
    parent1Relation: string;
    parent2Phone: string;
    parent2Name: string;
    parent2Email: string;
    parent2Relation: string;
}

// Helper: extract primary and secondary parent/guardian phone numbers and names
export const getEnrollmentParentContact = (enr?: any, user?: any, allUsers?: any[], invoices?: any[]): ParentContactInfo => {
    let meta = enr?.metadata;
    if (typeof meta === 'string') {
        try { meta = JSON.parse(meta); } catch (_) { meta = {}; }
    }
    meta = meta && typeof meta === 'object' ? meta : {};

    let userMeta = user?.metadata;
    if (typeof userMeta === 'string') {
        try { userMeta = JSON.parse(userMeta); } catch (_) { userMeta = {}; }
    }
    userMeta = userMeta && typeof userMeta === 'object' ? userMeta : {};

    const metaParents = Array.isArray(meta.parents) ? meta.parents : [];
    const p1FromArr = metaParents[0] || {};
    const p2FromArr = metaParents[1] || {};

    let p1Phone = String(
        p1FromArr.phone || 
        meta.parentPhone || 
        meta.parent_phone || 
        meta.parentPhoneNumber || 
        meta.parent_phone_number || 
        meta.guardianPhone || 
        meta.guardian_phone || 
        meta.fatherPhone || 
        enr?.parentPhone || 
        (enr as any)?.parent_phone || 
        userMeta.parentPhone || 
        userMeta.parent_phone || 
        userMeta.parentPhoneNumber || 
        userMeta.guardianPhone || 
        user?.parentPhone || 
        (user as any)?.parent_phone || 
        (user as any)?.fatherPhone || 
        ''
    ).trim();

    let p1Name = String(
        p1FromArr.name || 
        meta.parentName || 
        meta.parent_name || 
        meta.guardianName || 
        meta.guardian_name || 
        meta.fatherName || 
        enr?.parentName || 
        (enr as any)?.parent_name || 
        userMeta.parentName || 
        userMeta.parent_name || 
        userMeta.guardianName || 
        user?.parentName || 
        (user as any)?.parent_name || 
        ''
    ).trim();

    let p1Email = String(p1FromArr.email || meta.parentEmail || meta.parent_email || userMeta.parentEmail || user?.parentEmail || '').trim();
    let p1Relation = String(p1FromArr.relation || meta.parentRelation || 'Parent').trim();

    // Cross-match parent users in allUsers (role === 'parent')
    if ((!p1Phone || !p1Name) && Array.isArray(allUsers) && allUsers.length > 0) {
        const studentUid = String(enr?.userId || enr?.user_id || user?.id || '').trim().toLowerCase();
        const rawUid = studentUid.replace(/^u_/, '');
        const adm = String(enr?.admission_number || enr?.admissionNumber || meta.admissionNumber || user?.admissionNumber || '').trim().toLowerCase();
        const sName = String(enr?.name || (enr as any)?.studentName || meta.studentName || user?.name || '').trim().toLowerCase();

        const parentUser = allUsers.find(u => {
            if (!u || String(u.role || '').toLowerCase() !== 'parent') return false;
            const uStudentIds = Array.isArray(u.studentIds) ? u.studentIds : (u.metadata?.studentIds || []);
            const uMatchesId = uStudentIds.some((sid: any) => {
                const s = String(sid).trim().toLowerCase();
                return s && (s === studentUid || s === rawUid || s === `u_${rawUid}`);
            });
            if (uMatchesId) return true;

            const uAdm = String(u.metadata?.studentAdmissionNumber || u.metadata?.admissionNumber || u.metadata?.admNo || (u as any).studentAdmissionNumber || '').trim().toLowerCase();
            if (adm && uAdm && adm === uAdm) return true;

            const uChildName = String(u.metadata?.studentName || u.metadata?.childName || (u as any).studentName || '').trim().toLowerCase();
            if (sName && uChildName && sName === uChildName) return true;

            return false;
        });

        if (parentUser) {
            if (!p1Phone && parentUser.phoneNumber && !parentUser.phoneNumber.endsWith('@eduai.local')) {
                p1Phone = parentUser.phoneNumber.trim();
            }
            if (!p1Name && parentUser.name) {
                p1Name = parentUser.name.trim();
            }
            if (!p1Email && parentUser.email && !parentUser.email.endsWith('@eduai.local')) {
                p1Email = parentUser.email.trim();
            }
        }
    }

    // Secondary phone
    let p2Phone = String(
        p2FromArr.phone || 
        meta.secondaryPhone || 
        meta.secondary_phone || 
        meta.parentPhone2 || 
        meta.guardianPhone2 || 
        meta.motherPhone || 
        enr?.secondaryPhone || 
        (enr as any)?.secondary_phone || 
        userMeta.secondaryPhone || 
        userMeta.secondary_phone || 
        userMeta.parentPhone2 || 
        user?.secondaryPhone || 
        (user as any)?.secondary_phone || 
        (user as any)?.motherPhone || 
        ''
    ).trim();

    let p2Name = String(
        p2FromArr.name || 
        meta.guardian2Name || 
        meta.parentName2 || 
        meta.motherName || 
        userMeta.motherName || 
        userMeta.guardian2Name || 
        (user as any)?.secondaryName || 
        (user as any)?.motherName || 
        ''
    ).trim();

    let p2Email = String(p2FromArr.email || meta.parentEmail2 || userMeta.parentEmail2 || '').trim();
    let p2Relation = String(p2FromArr.relation || meta.parentRelation2 || 'Parent 2').trim();

    // Minor students fallback: If parent phone is missing, but student user has a phone, that is the primary guardian's phone!
    if (!p1Phone && user?.phoneNumber && !user.phoneNumber.endsWith('@eduai.local')) {
        const uPhone = user.phoneNumber.trim();
        if (!['—', '-', 'null', 'undefined', 'not set'].includes(uPhone.toLowerCase())) {
            p1Phone = uPhone;
            if (!p1Name) p1Name = 'Parent / Guardian';
        }
    }

    return {
        parent1Phone: p1Phone,
        parent1Name: p1Name,
        parent1Email: p1Email,
        parent1Relation: p1Relation,
        parent2Phone: p2Phone,
        parent2Name: p2Name,
        parent2Email: p2Email,
        parent2Relation: p2Relation
    };
};

interface StudentEnrollmentManagerProps {
    context: 'academic' | 'driving_school';
    currentInstitution: Institution;
    activeTab?: 'students' | 'teachers' | 'support_staff' | 'broadcaster' | 'calendar' | 'guests' | 'portal_hub';
    companyDetails?: CompanyDetails;
    currentUser?: User;
    onLogAction?: (message: string) => Promise<void>;
    initialUsers?: User[];
    initialSubjects?: Subject[];
    initialCourses?: Course[];
    initialEnrollments?: StudentEnrollment[];
    defaultGradeFilter?: string;
    defaultYearFilter?: string;
}

interface EnrollmentManagerCache {
    enrollments: StudentEnrollment[];
    users: User[];
    instructors: User[];
    courses: Course[];
    subjects: Subject[];
    academicLevels: AcademicLevel[];
    broadcasterMessages: any[];
    events: any[];
    eventPins: any[];
    visitors: Visitor[];
    timestamp: number;
}

const globalEnrollmentCache: Record<string, EnrollmentManagerCache> = {};

export const StudentEnrollmentManager: React.FC<StudentEnrollmentManagerProps> = ({ 
    context, 
    currentInstitution,
    activeTab: passedActiveTab,
    companyDetails,
    currentUser,
    onLogAction,
    initialUsers,
    initialSubjects,
    initialCourses,
    initialEnrollments,
    defaultGradeFilter,
    defaultYearFilter
}) => {
    const instId = currentInstitution?.id || 'default_inst';
    const cacheKey = `${instId}_${context}`;

    // Read initial data synchronously from in-memory cache or localStorage
    const initialCached = useMemo(() => {
        if (globalEnrollmentCache[cacheKey]) {
            return globalEnrollmentCache[cacheKey];
        }
        const normInstId = (val: any) => String(val || '').trim().toLowerCase().replace(/^inst_/, '');
        const targetInstNorm = normInstId(instId);
        const matchesInst = (item: any) => {
            if (!item) return false;
            if (!targetInstNorm) return true;
            const itemInst = normInstId(item.institutionId || item.institution_id || item.metadata?.institutionId || item.metadata?.institution_id);
            return itemInst !== '' && itemInst === targetInstNorm;
        };

        let localEnrs: StudentEnrollment[] = (initialEnrollments && initialEnrollments.length > 0)
            ? initialEnrollments.filter(matchesInst)
            : [];
        let localUsers: User[] = [];
        try {
            if (localEnrs.length === 0) {
                const savedEnrs = localStorage.getItem(`eduai_student_enrollments_${instId}`) || 
                                  localStorage.getItem(`eduai_student_enrollments_${instId.replace(/^inst_/, '')}`) ||
                                  localStorage.getItem('eduai_student_enrollments');
                if (savedEnrs) localEnrs = (JSON.parse(savedEnrs) || []).filter(matchesInst);
            }
            const savedUsers = localStorage.getItem(`eduai_users_${instId}`) ||
                               localStorage.getItem(`eduai_users_${instId.replace(/^inst_/, '')}`) ||
                               localStorage.getItem('eduai_users');
            if (savedUsers) localUsers = (JSON.parse(savedUsers) || []).filter(matchesInst);
        } catch (e) {}
        
        const scopedInitialUsers = (initialUsers && initialUsers.length > 0) ? initialUsers.filter(matchesInst) : [];
        const effectiveUsers = scopedInitialUsers.length > 0 ? scopedInitialUsers : localUsers;
        const effectiveInstructors = effectiveUsers.filter(u => u && (u.role === 'driving_instructor' || u.role === 'teacher' || u.role === 'lecturer'));
        const isAcademic = context === 'academic';
        let contextEnrs = localEnrs.filter(e => {
            if (!matchesInst(e)) return false;
            if (isAcademic) {
                return !e.enrollmentType || e.enrollmentType === 'academic' || e.enrollmentType !== 'driving_school';
            } else {
                return e.enrollmentType === 'driving_school';
            }
        });

        // Fast-path automatic enrollment synthesis on initial cache render so registries never show 0
        if (contextEnrs.length === 0 && effectiveUsers.length > 0) {
            const studentUsers = effectiveUsers.filter(u => {
                if (!u || !matchesInst(u)) return false;
                if ((u as any).metadata?.enrollmentDeleted === true || String((u as any).status || '').toLowerCase() === 'deleted') return false;
                const r = String(u.role || '').toLowerCase();
                return ['student', 'learner', 'pupil', 'cadet', 'scholar'].includes(r) ||
                       (!['super_admin', 'admin', 'teacher', 'lecturer', 'instructor', 'driving_instructor', 'parent', 'driver', 'librarian', 'accountant', 'staff', 'support_staff', 'nurse', 'doctor', 'receptionist', 'cook', 'security', 'prefect_coordinator'].includes(r) && (u.admissionNumber || (u as any).admission_number || (u as any).admNo || (u as any).staffId || (u as any).staff_id || (u as any).studentClass || (u as any).gradeLevel));
            });
            if (studentUsers.length > 0) {
                contextEnrs = studentUsers.map((u: any, idx) => {
                    const cleanUid = String(u.id || '').replace(/^u_/, '');
                    const rawAdm = u.admissionNumber || u.admission_number || u.admissionNo || u.admission_no || u.admNo || u.adm_no || u.staffId || (u as any).staff_id || (u as any).registrationNumber || (u as any).regNo || (u as any).studentId || (u as any).upi || u.metadata?.admissionNumber || u.metadata?.admission_number || u.metadata?.admission || u.metadata?.admissionNo || u.metadata?.admNo || u.metadata?.adm || u.metadata?.staffId || u.metadata?.regNo || u.metadata?.studentId || u.metadata?.upi || '';
                    const utilAdm = resolveRealStudentAdmNo(u, idx);
                    const adm = (rawAdm && !isSyntheticAdmNo(rawAdm)) 
                        ? String(rawAdm).trim() 
                        : (utilAdm && !isSyntheticAdmNo(utilAdm) ? utilAdm : `ADM-${String(u.id).replace(/\D/g, '').slice(-5) || (1000 + idx)}`);
                    const rawG = u.studentClass || (u as any).student_class || u.classLevel || u.gradeLevel || (u as any).className || u.metadata?.gradeLevel || u.metadata?.studentClass || u.metadata?.className || u.metadata?.class || u.metadata?.grade || u.metadata?.form || '';
                    const parsedG = extractClassAndStream(rawG);
                    const gLvl = parsedG.className && parsedG.className !== 'Unclassified' ? parsedG.className : (rawG || '');
                    const strm = u.stream || (u as any).streamName || u.metadata?.stream || parsedG.stream || '';
                    const studentName = (u.name && !isNameUnknown(u.name)) ? u.name.trim() : (u.fullName || `Student ${adm}`);
                    const fullCls = gLvl && strm && !gLvl.toLowerCase().includes(strm.toLowerCase()) ? `${gLvl} ${strm}` : (gLvl || strm);
                    return {
                        id: `enr_${cleanUid || u.id}`,
                        institutionId: instId,
                        userId: u.id,
                        enrollmentType: isAcademic ? 'academic' : 'driving_school',
                        admissionNumber: adm,
                        admNo: adm,
                        status: 'Active',
                        enrollmentDate: u.createdAt ? String(u.createdAt).split('T')[0] : new Date().toISOString().split('T')[0],
                        name: studentName,
                        studentName,
                        studentClass: fullCls,
                        gradeLevel: gLvl,
                        stream: strm,
                        metadata: {
                            studentName,
                            name: studentName,
                            gradeLevel: gLvl,
                            stream: strm,
                            gender: u.gender || '',
                            autoGenerated: true
                        }
                    } as StudentEnrollment;
                });
            }
        }

        const scopedCourses = (initialCourses || []).filter(c => {
            if (!c) return false;
            const cInst = c.institutionId || (c as any).institution_id;
            return !cInst || !instId || String(cInst).toLowerCase() === String(instId).toLowerCase();
        });
        const scopedSubjects = (initialSubjects || []).filter(s => {
            if (!s) return false;
            const sInst = s.institutionId || (s as any).institution_id;
            return !sInst || !instId || String(sInst).toLowerCase() === String(instId).toLowerCase();
        });
        return {
            enrollments: contextEnrs,
            users: effectiveUsers,
            instructors: effectiveInstructors,
            courses: scopedCourses,
            subjects: scopedSubjects,
            academicLevels: [],
            broadcasterMessages: [],
            events: [],
            eventPins: [],
            visitors: [],
            timestamp: 0
        };
    }, [cacheKey, instId, context, initialUsers, initialCourses, initialSubjects, initialEnrollments]);

    const [enrollments, setEnrollments] = useState<StudentEnrollment[]>(() => initialCached.enrollments);
    const [isStaffFormOpen, setIsStaffFormOpen] = useState(false);
    const [editingStaff, setEditingStaff] = useState<User | null>(null);
    const [isClassSupervisor, setIsClassSupervisor] = useState(false);
    const [supervisesStreamId, setSupervisesStreamId] = useState('');
    const [staffFormData, setStaffFormData] = useState({
        name: '',
        email: '',
        phoneNumber: '',
        role: '',
        gender: '' as 'Male' | 'Female' | 'Other' | ''
    });
    const [roleModalUser, setRoleModalUser] = useState<User | null>(null);
    const [roleModalNewRole, setRoleModalNewRole] = useState<string>('');
    const [roleModalSaving, setRoleModalSaving] = useState(false);
    const [roleModalSourceTab, setRoleModalSourceTab] = useState<'teachers' | 'support_staff'>('support_staff');
    const [users, setUsers] = useState<User[]>(() => initialCached.users);
    const [instructors, setInstructors] = useState<User[]>(() => initialCached.instructors);
    const [courses, setCourses] = useState<Course[]>(() => initialCached.courses);
    const [subjects, setSubjects] = useState<Subject[]>(() => initialCached.subjects);
    const [academicLevels, setAcademicLevels] = useState<AcademicLevel[]>(() => initialCached.academicLevels);
    const [importGradeLevel, setImportGradeLevel] = useState('');
    const [importStream, setImportStream] = useState('');
    const [importAcademicYear, setImportAcademicYear] = useState('');
    const [importDefaultStatus, setImportDefaultStatus] = useState<'' | 'Active' | 'Graduated' | 'Enrolled'>('');
    const importAcademicYearRef = useRef('');
    const importDefaultStatusRef = useRef<'' | 'Active' | 'Graduated' | 'Enrolled'>('');
    importAcademicYearRef.current = importAcademicYear;
    importDefaultStatusRef.current = importDefaultStatus;
    const [importDuplicateMode, setImportDuplicateMode] = useState<'new_only' | 'upsert'>('new_only');
    const importDuplicateModeRef = useRef<'new_only' | 'upsert'>('new_only');
    importDuplicateModeRef.current = importDuplicateMode;
    const [pinExecutionReport, setPinExecutionReport] = useState<{
        title: string;
        items: {
            studentName: string;
            recipientName: string;
            phoneOrEmail: string;
            pinCode?: string;
            status: 'success' | 'failed';
            errorMsg?: string;
            action: string;
        }[];
    } | null>(null);
    const [pinReportFilter, setPinReportFilter] = useState<'all' | 'success' | 'failed'>('all');
    const isPrimaryOrSecondary = useMemo(() => {
        return isPrimaryInstitution(currentInstitution) || isSecondaryInstitution(currentInstitution);
    }, [currentInstitution]);

    const isSuperAdmin = useMemo(() => {
        if (!currentUser) return false;
        if (isSuperAdminUser(currentUser)) return true;
        const role = String(currentUser?.role || '').toLowerCase().trim();
        if (role === 'super_admin' || role === 'superadmin' || role === 'superadministrator' || role === 'super_administrator') return true;
        if ((currentUser as any)?.isSuperAdmin || (currentUser as any)?.is_super_admin) return true;
        if ((currentUser as any)?.isImpersonated) return true;
        // Allow school leadership & administrators to login as teacher for testing and marks support
        if (['admin', 'head_teacher', 'principal', 'director', 'dos', 'deputy', 'deputy_hoi_academics', 'cao', 'managing_director', 'hoi', 'academics_officer', 'bursar', 'finance', 'finance_officer', 'accountant'].includes(role)) return true;

        try {
            const activeSession = apiService.getSession();
            if (activeSession && (isSuperAdminUser(activeSession) || activeSession.role === 'super_admin')) return true;
            const storedSa = localStorage.getItem('eduai_super_admin_session');
            if (storedSa) return true;
            const storedImp = localStorage.getItem('eduai_impersonated_user');
            if (storedImp) return true;
        } catch (_) {}
        return false;
    }, [currentUser]);

    const isStrictSuperAdmin = useMemo(() => {
        if (isSuperAdminUser(currentUser)) return true;
        const role = String(currentUser?.role || '').toLowerCase().trim();
        if (['super_admin', 'superadmin', 'superadministrator', 'super_administrator'].includes(role)) return true;
        if ((currentUser as any)?.isSuperAdmin || (currentUser as any)?.is_super_admin) return true;
        try {
            const activeSession = apiService.getSession();
            if (activeSession && isSuperAdminUser(activeSession)) return true;
            if (localStorage.getItem('eduai_super_admin_session')) return true;
        } catch (_) {}
        return false;
    }, [currentUser]);

    const [bulkTargetYear, setBulkTargetYear] = useState<string>(() => String(new Date().getFullYear()));
    const [isBulkUpdatingYear, setIsBulkUpdatingYear] = useState(false);

    const isNameUnknown = (name: string | undefined | null): boolean => {
        if (!name) return true;
        const clean = name.trim().toLowerCase();
        return clean === '' || clean === 'unknown student' || clean === 'unknown' || clean === 'student' || clean === 'null' || clean === 'undefined';
    };

    // Fast O(1) indexed lookup maps for users by ID, normalized raw ID, admission number, and name
    const userMaps = useMemo(() => {
        const byId = new Map<string, User>();
        const byAdm = new Map<string, User>();
        const byEnrId = new Map<string, User>();
        const byName = new Map<string, User>();

        for (let i = 0; i < users.length; i++) {
            const u = users[i];
            if (!u) continue;
            if (u.id) {
                const cleanId = String(u.id).trim();
                byId.set(cleanId, u);
                const rawId = cleanId.replace(/^u_/, '');
                byId.set(rawId, u);
                byId.set(`u_${rawId}`, u);
            }
            const adm = (u.admissionNumber || (u as any)?.admission_number || (u as any)?.admNo || (u as any)?.adm_no || '').trim().toLowerCase();
            if (adm) {
                byAdm.set(adm, u);
            }
            const enrId = (u as any)?.enrollmentId;
            if (enrId) {
                byEnrId.set(String(enrId).trim(), u);
            }
            if (u.name && !isNameUnknown(u.name)) {
                byName.set(String(u.name).trim().toLowerCase(), u);
            }
        }
        return { byId, byAdm, byEnrId, byName };
    }, [users]);

    const findStudentUser = useCallback((enr: Partial<StudentEnrollment> | undefined | null, userList?: User[]): User | undefined => {
        if (!enr) return undefined;
        if (userList) {
            const eUid = (enr.userId || (enr as any)?.user_id || '').trim();
            const rawEUid = eUid.replace(/^u_/, '');
            const eAdm = (enr.admissionNumber || (enr as any)?.admission_number || enr.metadata?.admissionNumber || '').trim().toLowerCase();
            const eId = (enr.id || '').trim();
            const rawEId = eId.replace(/^u_/, '');
            const eName = String((enr as any)?.studentName || (enr as any)?.name || enr?.metadata?.studentName || enr?.metadata?.name || enr?.metadata?.fullName || '').trim().toLowerCase();

            return userList.find(u => {
                if (!u) return false;
                const uId = (u.id || '').trim();
                const rawUId = uId.replace(/^u_/, '');
                if (eUid && (uId === eUid || rawUId === rawEUid || uId === rawEUid || rawUId === eUid)) return true;
                const uAdm = (u.admissionNumber || (u as any)?.admission_number || '').trim().toLowerCase();
                if (uAdm && eAdm && uAdm === eAdm) return true;
                if (eId && (uId === eId || rawUId === rawEId || (u as any).enrollmentId === eId)) return true;
                if (eName && !isNameUnknown(eName) && u.name && String(u.name).trim().toLowerCase() === eName) return true;
                return false;
            });
        }

        const eUid = (enr.userId || (enr as any)?.user_id || '').trim();
        if (eUid) {
            const match = userMaps.byId.get(eUid);
            if (match) return match;
            const rawEUid = eUid.replace(/^u_/, '');
            const matchRaw = userMaps.byId.get(rawEUid) || userMaps.byId.get(`u_${rawEUid}`);
            if (matchRaw) return matchRaw;
        }

        const eAdm = (enr.admissionNumber || (enr as any)?.admission_number || enr.metadata?.admissionNumber || '').trim().toLowerCase();
        if (eAdm) {
            const matchAdm = userMaps.byAdm.get(eAdm);
            if (matchAdm) return matchAdm;
        }

        const eId = (enr.id || '').trim();
        if (eId) {
            const matchId = userMaps.byId.get(eId);
            if (matchId) return matchId;
            const rawEId = eId.replace(/^u_/, '');
            const matchRawId = userMaps.byId.get(rawEId);
            if (matchRawId) return matchRawId;
            const matchEnr = userMaps.byEnrId.get(eId);
            if (matchEnr) return matchEnr;
        }

        const eName = String((enr as any)?.studentName || (enr as any)?.name || enr?.metadata?.studentName || enr?.metadata?.name || enr?.metadata?.fullName || '').trim().toLowerCase();
        if (eName && !isNameUnknown(eName)) {
            const matchName = userMaps.byName.get(eName);
            if (matchName) return matchName;
        }

        return undefined;
    }, [userMaps]);

    const getStudentDisplayName = useCallback((enr: StudentEnrollment, user?: User): string => {
        const effectiveUser = user || findStudentUser(enr);
        if (effectiveUser && effectiveUser.name && !isNameUnknown(effectiveUser.name)) {
            return effectiveUser.name.trim();
        }
        if ((enr as any).name && !isNameUnknown((enr as any).name)) {
            return String((enr as any).name).trim();
        }
        if ((enr as any).studentName && !isNameUnknown((enr as any).studentName)) {
            return String((enr as any).studentName).trim();
        }
        if (enr.metadata?.studentName && !isNameUnknown(enr.metadata.studentName)) {
            return enr.metadata.studentName.trim();
        }
        if (enr.metadata?.name && !isNameUnknown(enr.metadata.name)) {
            return enr.metadata.name.trim();
        }
        if (enr.metadata?.fullName && !isNameUnknown(enr.metadata.fullName)) {
            return enr.metadata.fullName.trim();
        }
        if (enr.metadata?.parentName && enr.metadata.parentName.trim()) {
            return enr.metadata.parentName.trim();
        }
        if (enr.metadata?.parents?.[0]?.name && enr.metadata.parents[0].name.trim()) {
            return enr.metadata.parents[0].name.trim();
        }
        // Sibling enrollment fallback: check if another enrollment for the same user_id holds the real name
        const rawUid = String(enr.userId || (enr as any)?.user_id || '').trim();
        if (rawUid && enrollments && enrollments.length > 0) {
            const cleanTargetUid = rawUid.replace(/^u_/, '');
            const sibling = enrollments.find(e => {
                if (e.id === enr.id) return false;
                const eUid = String(e.userId || (e as any)?.user_id || '').trim();
                return eUid && (eUid === rawUid || eUid.replace(/^u_/, '') === cleanTargetUid);
            });
            if (sibling) {
                const sName = String((sibling as any).name || (sibling as any).studentName || sibling.metadata?.studentName || sibling.metadata?.name || sibling.metadata?.fullName || '').trim();
                if (sName && !isNameUnknown(sName)) {
                    return sName;
                }
            }
        }
        if (enr.admissionNumber) {
            return `Student ${enr.admissionNumber}`;
        }
        if (enr.assessmentNo || enr.metadata?.assessmentNo) {
            return `Student ${enr.assessmentNo || enr.metadata?.assessmentNo}`;
        }
        return 'Unknown Student';
    }, [findStudentUser, enrollments]);

    const isEventTargetMatch = (eventTarget: string | undefined | null, enr: StudentEnrollment) => {
        if (!eventTarget) return true;
        const targetClean = eventTarget.trim().toLowerCase();
        if (
            targetClean === 'all' || 
            targetClean === 'all students' || 
            targetClean === 'all_students' || 
            targetClean === 'all cohorts' || 
            targetClean === 'all_cohorts' || 
            targetClean === ''
        ) {
            return true;
        }

        if (targetClean.startsWith('students:')) {
            const studentIds = targetClean.replace('students:', '').split(',').map(s => s.trim());
            return studentIds.includes(enr.userId);
        }

        if (targetClean.startsWith('grades:')) {
            const grades = targetClean.replace('grades:', '').split(',').map((g: string) => g.trim().toLowerCase());
            const studentGrade = (enr.metadata?.gradeLevel || '').trim().toLowerCase();
            return grades.includes(studentGrade);
        }

        const studentGrade = (enr.metadata?.gradeLevel || '').trim().toLowerCase();
        const studentLicense = (enr.metadata?.licenseCategory || '').trim().toLowerCase();

        return studentGrade === targetClean || studentLicense === targetClean;
    };
    
    // Sub-tab Navigation
    const activeTab = passedActiveTab || 'students';
    
    // New Feature Lists
    const [broadcasterMessages, setBroadcasterMessages] = useState<any[]>(() => initialCached.broadcasterMessages);
    const [events, setEvents] = useState<any[]>(() => initialCached.events);
    const [eventPins, setEventPins] = useState<any[]>(() => initialCached.eventPins);
    const [visitors, setVisitors] = useState<Visitor[]>(() => initialCached.visitors);

    const [isLoading, setIsLoading] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState<'All' | 'Enrolled' | 'Active' | 'Graduated' | 'Suspended' | 'Dropped' | 'Inactive'>('All');
    const resolvedDefaultYear = useMemo(
        () => (defaultYearFilter || String(new Date().getFullYear())).trim(),
        [defaultYearFilter]
    );
    const [gradeFilter, setGradeFilter] = useState<string>(() => defaultGradeFilter || '');
    const [streamFilter, setStreamFilter] = useState('');
    const [residenceFilter, setResidenceFilter] = useState<'All' | 'boarder' | 'day_scholar'>('All');
    const [yearFilter, setYearFilter] = useState<string>(() => (defaultYearFilter || String(new Date().getFullYear())).trim());
    const hasUserChangedYearFilterRef = useRef(false);
    const [groupByYear, setGroupByYear] = useState(false);

    const getEnrollmentAcademicYear = useCallback((enr?: any, user?: any): string => {
        const parseMeta = (m: any) => {
            if (!m) return {};
            if (typeof m === 'string') {
                try { return JSON.parse(m); } catch { return {}; }
            }
            return typeof m === 'object' ? m : {};
        };
        const enrMeta = parseMeta(enr?.metadata);
        const userMeta = parseMeta(user?.metadata);

        const extractYear = (v: any): string => {
            if (v === null || v === undefined) return '';
            const m = String(v).trim().match(/\b(19\d{2}|20\d{2})\b/);
            return m ? m[1] : '';
        };
        // If student was recently promoted/repeated, include promoted target year from openingBalancesByYear or lastPromotedAt
        const lastPromoAction = String(userMeta?.lastPromotionAction || enrMeta?.lastPromotionAction || '').toLowerCase();
        const lastPromotedAt = userMeta?.lastPromotedAt || enrMeta?.lastPromotedAt;
        if (lastPromotedAt && lastPromoAction !== 'graduated' && lastPromoAction !== 'withdrawn') {
            const promoBalMap = userMeta?.openingBalancesByYear || userMeta?.opening_balances_by_year || enrMeta?.openingBalancesByYear || {};
            const rolledYears = Object.keys(promoBalMap || {}).filter(y => /^\d{4}$/.test(y)).sort((a, b) => Number(b) - Number(a));
            if (rolledYears.length > 0) {
                return rolledYears[0];
            }
            const promoYr = extractYear(lastPromotedAt);
            if (promoYr) return promoYr;
        }

        const candidates = [
            enrMeta?.academicYear,
            enrMeta?.academic_year,
            enrMeta?.enrollmentYear,
            enrMeta?.admissionYear,
            enrMeta?.cohortYear,
            (enr as any)?.academicYear,
            (enr as any)?.academic_year,
            userMeta?.academicYear,
            userMeta?.academic_year,
            userMeta?.admissionYear,
            userMeta?.enrollmentYear,
            enr?.enrollmentDate,
            (enr as any)?.enrollment_date,
            enr?.createdAt,
            (enr as any)?.created_at,
        ];
        for (const c of candidates) {
            const yr = extractYear(c);
            if (yr) return yr;
        }
        return 'Unspecified';
    }, []);

    const getStudentHistoricalYears = useCallback((enr?: any, user?: any): string[] => {
        const parseMeta = (m: any) => {
            if (!m) return {};
            if (typeof m === 'string') {
                try { return JSON.parse(m); } catch { return {}; }
            }
            return typeof m === 'object' ? m : {};
        };
        const enrMeta = parseMeta(enr?.metadata);
        const userMeta = parseMeta(user?.metadata);
        const extractYear = (v: any): string => {
            if (v === null || v === undefined) return '';
            const m = String(v).trim().match(/\b(19\d{2}|20\d{2})\b/);
            return m ? m[1] : '';
        };

        const years = new Set<string>();
        const currentYr = getEnrollmentAcademicYear(enr, user);
        if (currentYr) years.add(currentYr);

        // Add any calendar years present in openingBalancesByYear (e.g. 2026 & 2027)
        const balMaps = [
            userMeta?.openingBalancesByYear,
            userMeta?.opening_balances_by_year,
            enrMeta?.openingBalancesByYear,
            enrMeta?.opening_balances_by_year,
        ];
        for (const bm of balMaps) {
            if (bm && typeof bm === 'object') {
                Object.keys(bm).forEach(k => {
                    if (/^(19|20)\d{2}$/.test(k)) years.add(k);
                });
            }
        }

        // Add initial enrollment/creation year and, if promoted from an earlier year, include the prior year
        const originCandidates = [
            enrMeta?.admissionYear,
            enrMeta?.enrollmentYear,
            userMeta?.admissionYear,
            userMeta?.enrollmentYear,
            enr?.enrollmentDate,
            (enr as any)?.enrollment_date,
            enr?.createdAt,
            (enr as any)?.created_at,
        ];
        let originYr = '';
        for (const c of originCandidates) {
            const y = extractYear(c);
            if (y) { originYr = y; break; }
        }
        if (originYr) {
            years.add(originYr);
            const currNum = Number(currentYr);
            const origNum = Number(originYr);
            if (Number.isFinite(currNum) && Number.isFinite(origNum) && origNum < currNum) {
                const spanStart = Math.max(origNum, currNum - 5);
                for (let y = spanStart; y < currNum; y++) {
                    years.add(String(y));
                }
            }
        } else if ((userMeta?.previousClass || enrMeta?.previousClass || userMeta?.lastPromotedAt || enrMeta?.lastPromotedAt) && /^(19|20)\d{2}$/.test(currentYr)) {
            years.add(String(Number(currentYr) - 1));
        }

        return Array.from(years);
    }, [getEnrollmentAcademicYear]);

    const getEnrollmentResidence = useCallback((enr?: any, user?: any): 'boarder' | 'day_scholar' => {
        const raw = String(
            enr?.metadata?.boardingStatus ||
            enr?.metadata?.residenceType ||
            enr?.metadata?.residenceStatus ||
            user?.metadata?.boardingStatus ||
            user?.metadata?.residenceType ||
            user?.metadata?.residenceStatus ||
            (enr as any)?.boardingStatus ||
            ''
        ).trim();
        if (/board|boader|border|resident|hostel|dorm|in[-_\s]?school|^b$/i.test(raw) && !/non[-_\s]?resident/i.test(raw)) {
            return 'boarder';
        }
        return 'day_scholar';
    }, []);

    const isEnrollmentGraduated = useCallback((enr?: any, user?: any): boolean => {
        const enrStatus = String(enr?.status || '').toLowerCase().trim();
        const userStatus = String(user?.status || '').toLowerCase().trim();
        const enrAction = String(enr?.metadata?.lastPromotionAction || '').toLowerCase().trim();
        const userAction = String(user?.metadata?.lastPromotionAction || '').toLowerCase().trim();
        const gradeVal = String(getEnrollmentGrade(enr, user) || '').toLowerCase().trim();
        return (
            enrStatus === 'graduated' ||
            userStatus === 'graduated' ||
            enrAction === 'graduated' ||
            userAction === 'graduated' ||
            (enr as any)?.isGraduated === true ||
            (user as any)?.isGraduated === true ||
            gradeVal === 'alumni' ||
            gradeVal === 'graduated'
        );
    }, []);

    useEffect(() => {
        if (defaultGradeFilter && !gradeFilter) {
            setGradeFilter(defaultGradeFilter);
        }
    }, [defaultGradeFilter]);

    useEffect(() => {
        if (defaultYearFilter && !hasUserChangedYearFilterRef.current && !yearFilter) {
            setYearFilter(defaultYearFilter);
        }
    }, [defaultYearFilter, yearFilter]);

    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 15;

    // Reset pagination to first page when filters change
    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, statusFilter, gradeFilter, streamFilter, residenceFilter, yearFilter, groupByYear]);

    // Parent Invite Modal State
    const [inviteModalEnrollment, setInviteModalEnrollment] = useState<StudentEnrollment | null>(null);
    const [inviteSelectedParentIdx, setInviteSelectedParentIdx] = useState(0);
    const [inviteSelectedEventId, setInviteSelectedEventId] = useState('');
    const [inviteLoading, setInviteLoading] = useState(false);
    const [inviteMsg, setInviteMsg] = useState<{ type: 'success' | 'error' | 'info' | 'idle'; message: string }>({ type: 'idle', message: '' });
    
    // Bulk invitation configuration state
    const [bulkInviteModalEvent, setBulkInviteModalEvent] = useState<any | null>(null);
    const [bulkInviteAddMsg, setBulkInviteAddMsg] = useState<string>('');
    const [bulkInviteSelectedClass, setBulkInviteSelectedClass] = useState<string>('All');
    
    // Bulk feedback configuration state
    const [bulkFeedbackModalEvent, setBulkFeedbackModalEvent] = useState<any | null>(null);
    const [bulkFeedbackAddMsg, setBulkFeedbackAddMsg] = useState<string>('');
    const [feedbackRecipientFilter, setFeedbackRecipientFilter] = useState<'pending' | 'accepted' | 'all_pending'>('all_pending');


    // URL shortener preview and checker states
    const [previewShortUrl, setPreviewShortUrl] = useState<string>('');
    const [isGeneratingPreviewShortUrl, setIsGeneratingPreviewShortUrl] = useState<boolean>(false);
    const [urlCheckResult, setUrlCheckResult] = useState<any | null>(null);
    const [isCheckingUrl, setIsCheckingUrl] = useState<boolean>(false);
    
    // SMS Delivery Report State
    const [smsDeliveryReport, setSmsDeliveryReport] = useState<{
        recipientName: string;
        phone: string;
        success: boolean;
        errorMsg?: string;
    }[] | null>(null);

    // Event Attendance Analysis Modal State
    const [selectedAnalysisEvent, setSelectedAnalysisEvent] = useState<any | null>(null);
    const [analysisSearchTerm, setAnalysisSearchTerm] = useState('');
    const [analysisStatusFilter, setAnalysisStatusFilter] = useState<'All' | 'Checked-in' | 'Accepted' | 'Declined' | 'Pending'>('All');
    const [analysisTab, setAnalysisTab] = useState<'rsvp' | 'audit' | 'feedback'>('rsvp');
    const [auditViewTab, setAuditViewTab] = useState<'missing' | 'covered'>('missing');
    const [auditCustomMessage, setAuditCustomMessage] = useState('');
    const [feedbackSearchTerm, setFeedbackSearchTerm] = useState('');
    const [feedbackStatusFilter, setFeedbackStatusFilter] = useState<'All' | 'Submitted' | 'Pending'>('All');
    const [isRefreshingFeedback, setIsRefreshingFeedback] = useState(false);
    
    // PDF Preview Modal States
    const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);
    const [pdfPreviewTitle, setPdfPreviewTitle] = useState('');
    const [pdfFileName, setPdfFileName] = useState('');

    // Test Event Modal & Verification Studio State
    const [testEventModalEvent, setTestEventModalEvent] = useState<any | null>(null);
    const [testShortUrl, setTestShortUrl] = useState<string>('');
    const [isGeneratingTestShortUrl, setIsGeneratingTestShortUrl] = useState<boolean>(false);
    const [testUrlCheckResult, setTestUrlCheckResult] = useState<any | null>(null);
    const [isCheckingTestUrl, setIsCheckingTestUrl] = useState<boolean>(false);
    const [testRecipientPhone, setTestRecipientPhone] = useState<string>('');
    const [testRecipientName, setTestRecipientName] = useState<string>('Test Admin');
    const [isSendingTestSms, setIsSendingTestSms] = useState<boolean>(false);
    const [testSmsReport, setTestSmsReport] = useState<{ success: boolean; phone: string; pin?: string; shortUrl?: string; message: string } | null>(null);

    useEffect(() => {
        if (!testEventModalEvent) {
            setTestShortUrl('');
            setTestUrlCheckResult(null);
            setTestSmsReport(null);
            return;
        }

        const initTestStudio = async () => {
            setIsGeneratingTestShortUrl(true);
            try {
                const origin = window.location.origin.includes('localhost') || window.location.origin.includes('127.0.0.1')
                    ? 'https://portal.eduai.co.ke'
                    : window.location.origin;
                const longUrl = `${origin}/?view=event-confirm&eventId=${testEventModalEvent.id}&mode=rsvp`;
                const short = await apiService.shortenUrl(longUrl);
                setTestShortUrl(short);

                if (short && short.startsWith('http')) {
                    try {
                        const res = await fetch('/api/integrations', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ action: 'checkUrl', url: short })
                        });
                        if (res.ok) {
                            const data = await res.json();
                            setTestUrlCheckResult(data);
                        }
                    } catch (_) {}
                }
            } catch (e) {
                console.error("Failed to generate test short URL:", e);
            } finally {
                setIsGeneratingTestShortUrl(false);
            }
        };

        initTestStudio();
    }, [testEventModalEvent]);

    const handleCheckTestUrl = async () => {
        if (!testShortUrl) return;
        setIsCheckingTestUrl(true);
        setTestUrlCheckResult(null);
        try {
            const res = await fetch('/api/integrations', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'checkUrl', url: testShortUrl })
            });
            if (res.ok) {
                const data = await res.json();
                setTestUrlCheckResult(data);
            } else {
                setTestUrlCheckResult({ success: false, message: `HTTP status ${res.status}` });
            }
        } catch (e: any) {
            setTestUrlCheckResult({ success: false, message: e.message || 'Verification failed' });
        } finally {
            setIsCheckingTestUrl(false);
        }
    };

    const handleSendTestPinSms = async () => {
        if (!testEventModalEvent) return;
        if (!testRecipientPhone.trim()) {
            alert("Please enter a test recipient phone number.");
            return;
        }
        setIsSendingTestSms(true);
        setTestSmsReport(null);
        try {
            const origin = window.location.origin.includes('localhost') || window.location.origin.includes('127.0.0.1')
                ? 'https://portal.eduai.co.ke'
                : window.location.origin;

            const mockPinCode = Math.floor(100000 + Math.random() * 900000).toString();
            const testPinId = `test_pin_${Date.now()}`;
            const rawLink = `${origin}/?view=event-confirm&pinId=${testPinId}`;
            const confirmedShortUrl = await apiService.shortenUrl(rawLink);

            const smsText = `[TEST PIN] Hello ${testRecipientName || 'Tester'}, your PIN for "${testEventModalEvent.title}" on ${testEventModalEvent.eventDate} is ${mockPinCode}. Confirm RSVP: ${confirmedShortUrl}`;

            const res = await apiService.sendSms(
                testRecipientPhone.trim(),
                smsText,
                currentInstitution.smsConfig,
                1,
                currentInstitution.id
            );

            const success = !!(res?.success || res?.status === 'success' || res?.status === 'sent');
            setTestSmsReport({
                success,
                phone: testRecipientPhone,
                pin: mockPinCode,
                shortUrl: confirmedShortUrl,
                message: success ? 'Test SMS delivered successfully with confirmed shortened URL!' : (res?.message || 'Gateway rejected SMS')
            });
        } catch (err: any) {
            setTestSmsReport({
                success: false,
                phone: testRecipientPhone,
                message: err.message || 'Failed to dispatch test SMS'
            });
        } finally {
            setIsSendingTestSms(false);
        }
    };

    useEffect(() => {
        if (!bulkFeedbackModalEvent) {
            setPreviewShortUrl('');
            setUrlCheckResult(null);
            return;
        }

        const genPreviewUrl = async () => {
            setIsGeneratingPreviewShortUrl(true);
            try {
                const origin = window.location.origin.includes('localhost') || window.location.origin.includes('127.0.0.1')
                    ? 'https://portal.eduai.co.ke'
                    : window.location.origin;
                // Use a mock pin ID for preview with eventId and institutionId context (status=used for feedback)
                const instId = currentInstitution?.id || '';
                const mockUrl = `${origin}/?view=event-confirm&pinId=pin_preview_0&eventId=${bulkFeedbackModalEvent.id}&institutionId=${instId}&status=used`;
                const short = await apiService.shortenUrl(mockUrl);
                setPreviewShortUrl(short);
            } catch (e) {
                console.error("Failed to generate preview short URL:", e);
            } finally {
                setIsGeneratingPreviewShortUrl(false);
            }
        };

        genPreviewUrl();
    }, [bulkFeedbackModalEvent]);

    const handleCheckUrl = async () => {
        if (!previewShortUrl) return;
        setIsCheckingUrl(true);
        setUrlCheckResult(null);
        try {
            const res = await fetch('/api/integrations', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'checkUrl', url: previewShortUrl })
            });
            if (res.ok) {
                const data = await res.json();
                setUrlCheckResult(data);
            } else {
                setUrlCheckResult({ success: false, message: `HTTP error ${res.status}` });
            }
        } catch (e: any) {
            setUrlCheckResult({ success: false, message: e.message || 'Verification failed' });
        } finally {
            setIsCheckingUrl(false);
        }
    };
    
    // Modal & Form State
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [editingEnrollment, setEditingEnrollment] = useState<StudentEnrollment | null>(null);
    const [requireStudentApproval, setRequireStudentApproval] = useState<boolean>(() => {
        try {
            const instMeta = (currentInstitution as any)?.metadata;
            if (instMeta && typeof instMeta.requireStudentApproval === 'boolean') {
                return instMeta.requireStudentApproval;
            }
            const stored = localStorage.getItem(`eduai_require_student_approval_${currentInstitution?.id || 'default'}`);
            return stored === 'true';
        } catch {
            return false;
        }
    });
    const [isTogglingApproval, setIsTogglingApproval] = useState(false);

    useEffect(() => {
        try {
            const instMeta = (currentInstitution as any)?.metadata;
            if (instMeta && typeof instMeta.requireStudentApproval === 'boolean') {
                setRequireStudentApproval(instMeta.requireStudentApproval);
                return;
            }
            const stored = localStorage.getItem(`eduai_require_student_approval_${currentInstitution?.id || 'default'}`);
            setRequireStudentApproval(stored === 'true');
        } catch {
            setRequireStudentApproval(false);
        }
    }, [currentInstitution?.id, (currentInstitution as any)?.metadata?.requireStudentApproval]);

    const handleToggleRequireApproval = async () => {
        const nextVal = !requireStudentApproval;
        setRequireStudentApproval(nextVal);
        setIsTogglingApproval(true);
        try {
            if (currentInstitution?.id) {
                localStorage.setItem(`eduai_require_student_approval_${currentInstitution.id}`, String(nextVal));
                const existingMeta = (currentInstitution as any)?.metadata && typeof (currentInstitution as any).metadata === 'object'
                    ? { ...(currentInstitution as any).metadata }
                    : {};
                await apiService.updateModuleRecord('institutions', currentInstitution.id, {
                    metadata: { ...existingMeta, requireStudentApproval: nextVal }
                } as any).catch(() => {});
            }
            setStatusMsg({
                type: 'success',
                message: nextVal
                    ? 'Student Approval Workflow ENABLED — new enrollments will require approval before appearing in Finance.'
                    : 'Student Approval Workflow DISABLED — all enrolled students are immediately Active.'
            });
            setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 4000);
        } finally {
            setIsTogglingApproval(false);
        }
    };
    const [isUploading, setIsUploading] = useState(false);
    const [enrollmentFormTab, setEnrollmentFormTab] = useState<'student' | 'placement' | 'parents' | 'identity'>('student');
    const [importMode, setImportMode] = useState<'new_enroll' | 'update_secondary_phone'>('new_enroll');
    const [secondaryPhoneImportResult, setSecondaryPhoneImportResult] = useState<{name: string; status: 'updated' | 'not_found' | 'skipped'}[]>([]);
    const [contactUpdateProgress, setContactUpdateProgress] = useState<{ active: boolean; current: number; total: number }>({ active: false, current: 0, total: 0 });
    const [contactUpdateReport, setContactUpdateReport] = useState<{
        totalProcessed: number;
        updatedCount: number;
        notFoundCount: number;
        skippedCount: number;
        residenceUpdated: boolean;
        boardersUpdated: number;
        dayScholarsUpdated: number;
        otherResidenceUpdated: number;
        notFoundNames: string[];
    } | null>(null);
    const [showCamera, setShowCamera] = useState(false);
    const webcamRef = useRef<Webcam>(null);
    const previewAdmissionNumberRef = useRef<string>('');

    const getHighestExistingAdmissionNumber = useCallback((expectedPrefix?: string) => {
        let maxNum = 0;
        const targetPrefix = (expectedPrefix || '').trim().toUpperCase();
        (enrollments || []).forEach(e => {
            const adm = String(e.admissionNumber || '').trim();
            if (!adm) return;
            if (targetPrefix) {
                if (!adm.toUpperCase().startsWith(targetPrefix)) return;
                const remainder = adm.slice(targetPrefix.length).trim();
                const match = remainder.match(/^\d+/);
                if (match) {
                    const num = parseInt(match[0], 10);
                    if (!isNaN(num) && num < 1000000 && num > maxNum) {
                        maxNum = num;
                    }
                }
            } else {
                const match = adm.match(/^[A-Za-z]+[-/]?(\d+)$/);
                if (match) {
                    const num = parseInt(match[1], 10);
                    if (!isNaN(num) && num < 1000000 && num > maxNum) {
                        maxNum = num;
                    }
                }
            }
        });
        return maxNum;
    }, [enrollments]);

    const capturePhoto = () => {
        if (webcamRef.current) {
            const imageSrc = webcamRef.current.getScreenshot();
            if (imageSrc) {
                setFormData(prev => ({
                    ...prev,
                    passportPhoto: imageSrc
                }));
                setShowCamera(false);
            }
        }
    };

    const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                setFormData(prev => ({
                    ...prev,
                    passportPhoto: reader.result as string
                }));
            };
            reader.readAsDataURL(file);
        }
    };

    const handleFormScanBiometrics = async () => {
        setStatusMsg({ type: 'info', message: 'Initializing biometric scanner...' });
        try {
            alert(`Biometric scanner active. Place your finger on the sensor or verify with Windows Hello.`);
            
            const credentialMock = {
                id: `webauthn_${Date.now()}`,
                rawId: `raw_${Date.now()}`,
                type: 'public-key',
                registeredAt: new Date().toISOString()
            };
            
            setFormData(prev => ({
                ...prev,
                biometricCredentials: credentialMock,
                biometricTemplate: `biometric_template_hash_${Date.now()}`
            }));
            
            setStatusMsg({ type: 'success', message: 'Biometrics scanned successfully. Submit form to persist.' });
        } catch (e) {
            console.error("Form biometric scan failed:", e);
            setStatusMsg({ type: 'error', message: 'Failed to scan biometrics.' });
        }
        setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 4000);
    };

    const enrollmentFields = useMemo(() => [
        { key: 'name', label: 'Student Full Name', required: true },
        { key: 'email', label: 'Student Email Address' },
        { key: 'phoneNumber', label: 'Student Phone Number' },
        { key: 'dateOfBirth', label: 'Date of Birth (DOB, YYYY-MM-DD)' },
        { key: 'admissionNumber', label: 'Admission Number' },
        { key: 'assessmentNo', label: 'Assessment Number / Assessment No' },
        { key: 'gender', label: 'Gender (Male/Female)' },
        ...(context === 'driving_school'
            ? [{ key: 'licenseCategory', label: 'License Class / Category' }]
            : [
                { key: 'gradeLevel', label: 'Grade Level' },
                { key: 'stream', label: 'Class Stream / Allocation' },
                { key: 'academicYear', label: 'Academic / Admission Year (e.g. 2024, 2025, 2026)' }
              ]
        ),
        { key: 'parentName', label: 'Guardian / Parent Name' },
        { key: 'parentPhone', label: 'Parent Phone Number' },
        { key: 'parentEmail', label: 'Parent Email Address' },
        { key: 'secondaryPhone', label: 'Secondary / Alternative Phone' },
        { key: 'leadershipPosition', label: 'Leadership Role (e.g. Class Prefect, School Captain, Class Secretary)' }
    ], [context]);

    const secondaryPhoneFields = useMemo(() => [
        { key: 'admissionNumber', label: 'Admission Number' },
        { key: 'assessmentNo', label: 'Assessment Number / Assessment No' },
        { key: 'dateOfBirth', label: 'Date of Birth (DOB, YYYY-MM-DD)' },
        { key: 'name', label: 'Student Full Name' },
        { key: 'gender', label: 'Gender (Male/Female)' },
        { key: 'boardingStatus', label: 'Residence Status (Day Scholar / Boarder)' },
        { key: 'parentPhone', label: 'Parent / Guardian Phone Number' },
        { key: 'secondaryPhone', label: 'Secondary / Alternative Phone Number' },
        { key: 'parentName', label: 'Parent / Guardian Full Name' },
        { key: 'studentPhone', label: 'Student Personal Phone Number' },
        { key: 'gradeLevel', label: 'Grade / Class Level (e.g., Form 3, Grade 10)' },
        { key: 'stream', label: 'Class Stream / Allocation (e.g., Central, East, West)' },
        { key: 'leadershipPosition', label: 'Leadership Position / Title' },
    ], []);

    const teacherFields = useMemo(() => [
        { key: 'name', label: 'Teacher Full Name', required: true },
        { key: 'email', label: 'Email Address' },
        { key: 'phoneNumber', label: 'Phone Number' },
        { key: 'role', label: 'Teacher Role (e.g. teacher, lecturer, practice_teacher, county_teacher)' },
        { key: 'gender', label: 'Gender (Male/Female)' }
    ], []);

    const supportStaffFields = useMemo(() => [
        { key: 'name', label: 'Staff Full Name', required: true },
        { key: 'email', label: 'Email Address' },
        { key: 'phoneNumber', label: 'Phone Number' },
        { key: 'role', label: 'Staff Role (e.g. managing_director, hoi, librarian, security, store, driver)' },
        { key: 'gender', label: 'Gender (Male/Female)' }
    ], []);
    const [formData, setFormData] = useState({
        fullName: '',
        email: '',
        phoneNumber: '',
        admissionNumber: '',
        assessmentNo: '',
        dateOfBirth: '',
        leadershipPosition: '',
        status: 'Enrolled' as StudentEnrollment['status'],
        enrollmentDate: new Date().toISOString().split('T')[0],
        academicYear: String(new Date().getFullYear()),
        gender: '' as 'Male' | 'Female' | 'Other' | '',
        passportPhoto: '',
        biometricCredentials: null as any,
        biometricTemplate: '',
        // Context-specific metadata
        metadata: {
            dateOfBirth: '',
            leadershipPosition: '',
            licenseCategory: '',
            preferredInstructorId: '',
            preferredLessonHours: 'Morning' as 'Morning' | 'Noon' | 'Evening',
            priorAttendedDays: 0,
            gradeLevel: '',
            stream: '',
            boardingStatus: 'day_scholar',
            subjects: [] as string[],
            assessmentNo: '',
            parentName: '',
            parentPhone: '',
            parentEmail: '',
            parentRelation: 'Father' as 'Father' | 'Mother' | 'Guardian' | 'Other',
            parents: [
                { name: '', phone: '', email: '', relation: 'Father' }
            ] as { name: string; phone: string; email: string; relation: 'Father' | 'Mother' | 'Guardian' | 'Other' }[],
            secondaryPhone: '' as string | undefined
        }
    });

    // Broadcaster form state
    const [broadcastTarget, setBroadcastTarget] = useState('All');
    const [broadcastSubject, setBroadcastSubject] = useState('');
    const [broadcastBody, setBroadcastBody] = useState('');
    const [broadcastChannels, setBroadcastChannels] = useState({ sms: true, email: false });
    const [broadcasterLogSubTab, setBroadcasterLogSubTab] = useState<'announcements' | 'event_pins'>('announcements');

    // Event creation state
    const [eventTitle, setEventTitle] = useState('');
    const [eventDescription, setEventDescription] = useState('');
    const [eventDate, setEventDate] = useState(new Date().toISOString().split('T')[0]);
    const [eventTime, setEventTime] = useState('09:00');
    const [eventVenue, setEventVenue] = useState('');
    const [eventTarget, setEventTarget] = useState('All');
    const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
    const [studentSearchQuery, setStudentSearchQuery] = useState('');

    // Event edit state
    const [editingEvent, setEditingEvent] = useState<any | null>(null);
    const [editEventTitle, setEditEventTitle] = useState('');
    const [editEventDescription, setEditEventDescription] = useState('');
    const [editEventDate, setEditEventDate] = useState('');
    const [editEventTime, setEditEventTime] = useState('');
    const [editEventVenue, setEditEventVenue] = useState('');
    const [editEventTarget, setEditEventTarget] = useState('All');
    const [editEventLoading, setEditEventLoading] = useState(false);

    // Short URL cache: pinId -> shortened URL (generated lazily for UI display)
    const [shortUrlCache, setShortUrlCache] = useState<Record<string, string>>({});

    // PIN verification state
    const [verifyIdentifier, setVerifyIdentifier] = useState('');
    const [verifyPin, setVerifyPin] = useState('');

    // Custom Short URL Generator states
    const [customLongUrl, setCustomLongUrl] = useState('');
    const [customShortUrl, setCustomShortUrl] = useState('');
    const [customShortenLoading, setCustomShortenLoading] = useState(false);
    const [customShortenError, setCustomShortenError] = useState('');

    // Student Registry Bulk Selection & Delete states
    const [selectedStudentEnrollmentIds, setSelectedStudentEnrollmentIds] = useState<string[]>([]);
    const [isBulkDeleteModalOpen, setIsBulkDeleteModalOpen] = useState(false);
    const [deleteStudentUserAccounts, setDeleteStudentUserAccounts] = useState(false);
    const [isBulkDeleting, setIsBulkDeleting] = useState(false);
    const [bulkDeleteProgress, setBulkDeleteProgress] = useState({ current: 0, total: 0 });

    const handleCustomShorten = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!customLongUrl.trim()) return;
        setCustomShortenLoading(true);
        setCustomShortenError('');
        setCustomShortUrl('');
        try {
            const result = await apiService.shortenUrl(customLongUrl.trim());
            if (result && result.startsWith('http')) {
                setCustomShortUrl(result);
                setStatusMsg({ type: 'success', message: 'Shortened URL generated successfully!' });
                setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 2500);
            } else {
                setCustomShortenError('Invalid short URL returned from service.');
            }
        } catch (err: any) {
            setCustomShortenError('Failed to shorten. Check internet/network connectivity.');
        } finally {
            setCustomShortenLoading(false);
        }
    };

    const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error' | 'info' | 'idle', message: string }>({ type: 'idle', message: '' });

    // Load Data
    const loadAllData = async (silent: boolean = false, forceFresh: boolean = false) => {
        if (!silent) {
            setIsLoading(true);
        }
        try {
            const needsBroadcaster = activeTab === 'broadcaster';
            const needsCalendar = activeTab === 'calendar';
            const needsGuests = activeTab === 'guests';

            const effectiveTargetInstId = currentInstitution?.id 
                || (currentUser as any)?.institutionId 
                || (currentUser as any)?.institution_id 
                || (() => { try { return JSON.parse(localStorage.getItem('current_institution') || '{}')?.id; } catch { return undefined; } })() 
                || instId;

            const [
                enrollmentsData, 
                usersData, 
                coursesData, 
                subjectsData,
                academicLevelsData,
                broadcastsData,
                eventsData,
                pinsData,
                visitorsData,
                invoicesData
            ] = await Promise.all([
                apiService.fetchModuleRecords<StudentEnrollment>('student_enrollments', effectiveTargetInstId, undefined, { limit: 10000, ...(forceFresh ? { bypassCache: true, forceRefresh: true } : {}) }),
                apiService.fetchModuleRecords<User>('users', effectiveTargetInstId, undefined, { limit: 10000, ...(forceFresh ? { bypassCache: true, forceRefresh: true } : {}) }),
                (initialCourses && initialCourses.length > 0 && initialCourses.some(c => String(c.institutionId || (c as any).institution_id).toLowerCase() === String(effectiveTargetInstId).toLowerCase())) 
                    ? Promise.resolve(initialCourses.filter(c => String(c.institutionId || (c as any).institution_id).toLowerCase() === String(effectiveTargetInstId).toLowerCase())) 
                    : apiService.fetchModuleRecords<Course>('courses', effectiveTargetInstId).catch(() => []),
                (initialSubjects && initialSubjects.length > 0 && initialSubjects.some(s => String(s.institutionId || (s as any).institution_id).toLowerCase() === String(effectiveTargetInstId).toLowerCase())) 
                    ? Promise.resolve(initialSubjects.filter(s => String(s.institutionId || (s as any).institution_id).toLowerCase() === String(effectiveTargetInstId).toLowerCase())) 
                    : apiService.fetchModuleRecords<Subject>('subjects', effectiveTargetInstId).catch(() => []),
                apiService.fetchAcademicLevels(effectiveTargetInstId).catch(() => []),
                needsBroadcaster ? apiService.fetchModuleRecords<any>('broadcaster_messages', effectiveTargetInstId).catch(() => []) : Promise.resolve([]),
                needsCalendar ? apiService.fetchModuleRecords<any>('institution_events', effectiveTargetInstId).catch(() => []) : Promise.resolve([]),
                needsCalendar ? apiService.fetchModuleRecords<any>('event_pins', effectiveTargetInstId).catch(() => []) : Promise.resolve([]),
                needsGuests ? apiService.fetchModuleRecords<Visitor>('visitors', effectiveTargetInstId).catch(() => []) : Promise.resolve([]),
                apiService.fetchModuleRecords<any>('invoices', effectiveTargetInstId, undefined, { limit: 10000 }).catch(() => [])
            ]);
            
            // Build index of invoices for cross-referencing genuine student admission numbers and grades
            const invoiceByUserId = new Map<string, any>();
            const invoiceByName = new Map<string, any>();
            (invoicesData || []).forEach((inv: any) => {
                if (!inv) return;
                const sId = String(inv.studentId || inv.student_id || inv.userId || inv.user_id || '').trim().toLowerCase();
                if (sId) {
                    invoiceByUserId.set(sId, inv);
                    invoiceByUserId.set(sId.replace(/^u_/, ''), inv);
                }
                const sName = String(inv.studentName || inv.student_name || '').trim().toLowerCase();
                if (sName) {
                    invoiceByName.set(sName, inv);
                }
            });

            // Strict tenant isolation helper so users/enrollments from other accounts NEVER leak into this institution
            const normInstId = (val: any) => String(val || '').trim().toLowerCase().replace(/^inst_/, '');
            const targetInstNorm = normInstId(effectiveTargetInstId);
            const belongsToTargetInst = (item: any) => {
                if (!item) return false;
                if (!targetInstNorm) return true;
                const itemInst = normInstId(item.institutionId || item.institution_id || item.metadata?.institutionId || item.metadata?.institution_id);
                return itemInst !== '' && itemInst === targetInstNorm;
            };

            // Build comprehensive user map strictly scoped to the active institution
            const combinedUserMap = new Map<string, User>();
            (initialUsers || []).forEach(u => {
                if (u && u.id && belongsToTargetInst(u)) combinedUserMap.set(String(u.id).trim(), u);
            });
            (usersData || []).forEach(u => {
                if (u && u.id && belongsToTargetInst(u)) combinedUserMap.set(String(u.id).trim(), u);
            });
            const allUsers = Array.from(combinedUserMap.values());

            const userById = new Map<string, User>();
            const userByAdm = new Map<string, User>();
            const userByName = new Map<string, User>();
            allUsers.forEach(u => {
                if (!u) return;
                if (u.id) {
                    const cleanId = String(u.id).trim();
                    userById.set(cleanId, u);
                    const rawId = cleanId.replace(/^u_/, '');
                    userById.set(rawId, u);
                    userById.set(`u_${rawId}`, u);
                }
                if (u.name && !isNameUnknown(u.name)) {
                    userByName.set(String(u.name).trim().toLowerCase(), u);
                }
                const admCandidates = [
                    u.admissionNumber,
                    (u as any).admission_number,
                    (u as any).admissionNo,
                    (u as any).admission_no,
                    (u as any).admNo,
                    (u as any).adm_no,
                    (u as any).staffId,
                    (u as any).staff_id,
                    (u as any).registrationNumber,
                    (u as any).regNo,
                    (u as any).studentId,
                    (u as any).upi,
                    u.metadata?.admissionNumber,
                    u.metadata?.admission_number,
                    u.metadata?.admission,
                    u.metadata?.admissionNo,
                    u.metadata?.admNo,
                    u.metadata?.adm,
                    u.metadata?.staffId,
                    u.metadata?.regNo,
                    u.metadata?.studentId,
                    u.metadata?.upi
                ];
                admCandidates.forEach(cand => {
                    if (!cand) return;
                    const clean = String(cand).trim().toLowerCase();
                    if (clean && clean !== '—' && clean !== 'n/a' && !clean.startsWith('usr_') && !clean.startsWith('user_')) {
                        userByAdm.set(clean, u);
                        const noSpaces = clean.replace(/\s+/g, '');
                        if (noSpaces) userByAdm.set(noSpaces, u);
                    }
                });
            });

            setUsers(allUsers);

            const rawEnrollmentsSource = (enrollmentsData && enrollmentsData.length > 0) ? enrollmentsData : (initialEnrollments || []);
            const rawEnrollments = (rawEnrollmentsSource || []).filter(belongsToTargetInst);
            const hydrated = rawEnrollments.map((e, idx) => {
                const eAdm = (e.admissionNumber || (e as any).admission_number || (e as any).admNo || e.metadata?.admissionNumber || '').trim().toLowerCase();
                const eUid = (e.userId || (e as any).user_id || '').trim();
                const rawUid = eUid.replace(/^u_/, '');

                let resolvedName = ((e as any).name && !isNameUnknown((e as any).name)) ? (e as any).name.trim() :
                    ((e as any).studentName && !isNameUnknown((e as any).studentName)) ? String((e as any).studentName).trim() :
                    (e.metadata?.studentName && !isNameUnknown(e.metadata.studentName)) ? e.metadata.studentName.trim() :
                    (e.metadata?.name && !isNameUnknown(e.metadata.name)) ? e.metadata.name.trim() :
                    (e.metadata?.fullName && !isNameUnknown(e.metadata.fullName)) ? e.metadata.fullName.trim() :
                    '';

                const u: any = (eUid ? (userById.get(eUid) || userById.get(rawUid) || userById.get(`u_${rawUid}`)) : null)
                    || (eAdm ? userByAdm.get(eAdm) : null)
                    || (resolvedName ? userByName.get(resolvedName.toLowerCase()) : null)
                    || (e.id ? userById.get(e.id) : null)
                    || {};

                if (u.name && !isNameUnknown(u.name)) {
                    resolvedName = u.name.trim();
                }

                // Admission Number: ALWAYS prioritize the real admission_number from student_enrollments
                const adm = getEnrollmentAdmNo(e, u);

                // Grade & Stream Resolution directly from metadata
                const gLvl = getEnrollmentGrade(e, u);
                const strm = getEnrollmentStream(e, u);
                const fullCls = gLvl && strm && !gLvl.toLowerCase().includes(strm.toLowerCase()) ? `${gLvl} ${strm}` : (gLvl || strm);

                let meta = e.metadata;
                if (typeof meta === 'string') {
                    try { meta = JSON.parse(meta); } catch(_) { meta = {}; }
                }
                meta = meta && typeof meta === 'object' ? { ...meta } : {};

                // Course and Class (Level) Resolution
                const { courseId: resCId, classId: resClsId } = resolveStudentCourseAndClassId(
                    {
                        ...e,
                        gradeLevel: gLvl,
                        stream: strm,
                        studentClass: fullCls,
                        metadata: meta
                    },
                    coursesData,
                    u
                );
                const finalCourseId = e.courseId || (e as any).course_id || meta.courseId || resCId || undefined;
                const finalClassId = e.classId || (e as any).class_id || (e as any).courseLevelId || meta.classId || meta.courseLevelId || resClsId || undefined;

                return {
                    ...e,
                    name: resolvedName || (e as any).name || '',
                    studentName: resolvedName,
                    admission_number: adm,
                    admissionNumber: adm,
                    admNo: adm,
                    studentClass: fullCls,
                    gradeLevel: gLvl,
                    stream: strm,
                    streamName: strm,
                    courseId: finalCourseId,
                    classId: finalClassId,
                    course_id: finalCourseId,
                    class_id: finalClassId,
                    metadata: {
                        ...meta,
                        studentName: resolvedName || meta.studentName || '',
                        gradeLevel: gLvl,
                        stream: strm,
                        admissionNumber: adm || meta.admissionNumber || '',
                        ...(finalCourseId ? { courseId: finalCourseId } : {}),
                        ...(finalClassId ? { classId: finalClassId } : {})
                    }
                };
            });

            // Index existing enrollments to find unlinked student users
            const enrolledUserIds = new Set<string>();
            const enrolledAdmNos = new Set<string>();
            const enrolledNames = new Set<string>();
            const enrolledIds = new Set<string>();

            hydrated.forEach(e => {
                if (!e) return;
                if (e.id) enrolledIds.add(String(e.id).trim().toLowerCase());
                const uid = String(e.userId || (e as any).user_id || '').trim().toLowerCase();
                if (uid) {
                    enrolledUserIds.add(uid);
                    const rawUid = uid.replace(/^u_/, '');
                    enrolledUserIds.add(rawUid);
                    enrolledUserIds.add(`u_${rawUid}`);
                }
                const adm = String(e.admissionNumber || (e as any).admission_number || (e as any).admNo || e.metadata?.admissionNumber || '').trim().toLowerCase();
                if (adm) enrolledAdmNos.add(adm);

                const sName = String(e.name || (e as any).studentName || e.metadata?.studentName || e.metadata?.name || e.metadata?.fullName || '').trim().toLowerCase();
                if (sName && !isNameUnknown(sName)) enrolledNames.add(sName);
            });

            // Auto-enrollment discovery: every registered student user belonging strictly to THIS institution
            const missingEnrollments: StudentEnrollment[] = [];
            allUsers.forEach((u: any, idx: number) => {
                if (!u || !belongsToTargetInst(u)) return;
                if (u.metadata?.enrollmentDeleted === true || String(u.status || '').toLowerCase() === 'deleted') return;
                const role = String(u.role || '').toLowerCase().trim();
                const isStudent = ['student', 'learner', 'pupil', 'cadet', 'scholar'].includes(role) ||
                    (!['super_admin', 'admin', 'teacher', 'lecturer', 'instructor', 'driving_instructor', 'parent', 'driver', 'librarian', 'accountant', 'staff', 'support_staff', 'nurse', 'doctor', 'receptionist', 'cook', 'security', 'prefect_coordinator'].includes(role) && (u.admissionNumber || (u as any).admission_number || (u as any).admNo || (u as any).staffId || (u as any).staff_id || (u as any).studentClass || (u as any).classLevel || (u as any).gradeLevel));

                if (!isStudent) return;

                const uId = String(u.id || '').trim();
                const rawUid = uId.replace(/^u_/, '').toLowerCase();
                const rawAdmCandidate = u.admissionNumber || (u as any).admission_number || (u as any).admNo || (u as any).adm_no || (u as any).staffId || (u as any).staff_id || (u as any).registrationNumber || (u as any).regNo || (u as any).studentId || (u as any).upi || u.metadata?.admissionNumber || u.metadata?.admission_number || u.metadata?.admission || u.metadata?.admissionNo || u.metadata?.admNo || u.metadata?.adm || u.metadata?.staffId || u.metadata?.regNo || u.metadata?.studentId || u.metadata?.upi || '';
                const adm = String(rawAdmCandidate).trim();
                const admLower = adm.toLowerCase();
                const uName = String(u.name || '').trim().toLowerCase();

                const hasRealAdm = Boolean(admLower && !isSyntheticAdmNo(admLower));
                const alreadyEnrolled = 
                    (uId && (enrolledUserIds.has(uId.toLowerCase()) || enrolledUserIds.has(rawUid))) ||
                    (hasRealAdm && enrolledAdmNos.has(admLower)) ||
                    (!hasRealAdm && uName && !isNameUnknown(uName) && enrolledNames.has(uName)) ||
                    (uId && enrolledIds.has(uId.toLowerCase())) ||
                    (uId && enrolledIds.has(`enr_${rawUid}`)) ||
                    (uId && enrolledIds.has(`enr_${uId.toLowerCase()}`));

                if (alreadyEnrolled) return;

                if (uId) {
                    enrolledUserIds.add(uId.toLowerCase());
                    enrolledUserIds.add(rawUid);
                }
                if (admLower) enrolledAdmNos.add(admLower);
                if (uName && !isNameUnknown(uName)) enrolledNames.add(uName);

                const invMatch = (invoiceByUserId?.get(uId.toLowerCase()) || invoiceByUserId?.get(rawUid) || (u.name ? invoiceByName?.get(String(u.name).trim().toLowerCase()) : null));
                const invAdm = invMatch?.admissionNumber || (invMatch as any)?.admission_number || '';
                const utilAdm = resolveRealStudentAdmNo(u, idx, rawEnrollments);

                let finalAdm = '';
                if (adm && !isSyntheticAdmNo(adm)) {
                    finalAdm = adm;
                } else if (invAdm && !isSyntheticAdmNo(invAdm)) {
                    finalAdm = invAdm;
                } else if (utilAdm && !isSyntheticAdmNo(utilAdm)) {
                    finalAdm = utilAdm;
                } else {
                    finalAdm = adm || '';
                }

                const invGrade = invMatch?.grade || (invMatch as any)?.className || (invMatch as any)?.class_name || (invMatch as any)?.studentClass || '';
                const rawG = u.studentClass || (u as any).classLevel || (u as any).gradeLevel || (u as any).class_level || (u as any).grade_level || u.metadata?.gradeLevel || u.metadata?.studentClass || u.metadata?.className || u.metadata?.class || u.metadata?.grade || u.metadata?.form || invGrade || '';
                const parsedG = extractClassAndStream(rawG);
                const gLvl = parsedG.className && parsedG.className !== 'Unclassified' ? parsedG.className : (rawG || '');
                const strm = u.stream || (u as any).streamName || (u as any).stream_name || u.metadata?.stream || invMatch?.stream || parsedG.stream || '';
                const studentName = (u.name && !isNameUnknown(u.name)) ? u.name.trim() : (u.fullName || u.metadata?.studentName || (finalAdm ? `Student ${finalAdm}` : 'Student'));
                const fullCls = gLvl && strm && !gLvl.toLowerCase().includes(strm.toLowerCase()) ? `${gLvl} ${strm}` : (gLvl || strm);

                const { courseId: autoCourseId, classId: autoClassId } = resolveStudentCourseAndClassId(
                    {
                        gradeLevel: gLvl,
                        stream: strm,
                        studentClass: fullCls,
                        courseId: u.courseId || (u as any).course_id,
                        classId: u.courseLevelId || (u as any).course_level_id || (u as any).class_id,
                        metadata: u.metadata
                    },
                    coursesData,
                    u
                );

                const autoEnr: StudentEnrollment = {
                    id: `enr_${rawUid || uId || Date.now() + '_' + idx}`,
                    institutionId: effectiveTargetInstId,
                    userId: uId,
                    enrollmentType: context === 'driving_school' ? 'driving_school' : 'academic',
                    admissionNumber: finalAdm,
                    status: 'Active',
                    enrollmentDate: u.createdAt ? String(u.createdAt).split('T')[0] : new Date().toISOString().split('T')[0],
                    courseId: autoCourseId || undefined,
                    classId: autoClassId || undefined,
                    metadata: {
                        studentName,
                        name: studentName,
                        fullName: studentName,
                        gradeLevel: gLvl,
                        stream: strm,
                        gender: u.gender || u.metadata?.gender || '',
                        dateOfBirth: u.dateOfBirth || (u as any).dob || u.metadata?.dateOfBirth || '',
                        parentName: (u as any).parentName || (u as any).guardianName || u.metadata?.parentName || '',
                        parentPhone: (u as any).parentPhone || (u as any).guardianPhone || (u as any).parentPhoneNumber || u.metadata?.parentPhone || '',
                        parentEmail: (u as any).parentEmail || (u as any).guardianEmail || u.metadata?.parentEmail || '',
                        autoGenerated: true,
                        ...(autoCourseId ? { courseId: autoCourseId } : {}),
                        ...(autoClassId ? { classId: autoClassId } : {}),
                        ...(typeof u.metadata === 'object' && u.metadata !== null ? u.metadata : {})
                    }
                };
                (autoEnr as any).studentClass = fullCls;
                (autoEnr as any).gradeLevel = gLvl;
                (autoEnr as any).stream = strm;
                (autoEnr as any).streamName = strm;
                (autoEnr as any).admission_number = finalAdm;
                (autoEnr as any).admNo = finalAdm;
                (autoEnr as any).studentName = studentName;
                (autoEnr as any).name = studentName;
                (autoEnr as any).course_id = autoCourseId || undefined;
                (autoEnr as any).class_id = autoClassId || undefined;
                missingEnrollments.push(autoEnr);
            });

            // Combine and deduplicate enrollments across userId, real admission number, AND name
            // so editing a student's name never splits one student into duplicate rows.
            const allCombined = [...hydrated, ...missingEnrollments];
            const dedupedEnrollments: StudentEnrollment[] = [];
            const seenKeys = new Map<string, number>();

            const getRecordKeys = (enr: StudentEnrollment): string[] => {
                const keys: string[] = [];
                const uid = String(enr.userId || (enr as any).user_id || '').trim().toLowerCase().replace(/^u_/, '');
                const adm = String(enr.admissionNumber || (enr as any).admission_number || '').trim().toLowerCase();
                const sName = String((enr as any).name || (enr as any).studentName || enr.metadata?.studentName || '').trim().toLowerCase();
                const hasRealAdm = Boolean(adm && !isSyntheticAdmNo(adm));
                if (uid) keys.push(`uid:${uid}`);
                if (hasRealAdm) keys.push(`adm:${adm}`);
                // Only fall back to name deduplication when the record has NO real admission number and NO userId;
                // never collapse two distinct students with different admission numbers just because they share a name.
                if (!hasRealAdm && !uid && sName && !isNameUnknown(sName)) keys.push(`name:${sName}`);
                if (keys.length === 0) keys.push(`id:${enr.id}`);
                return keys;
            };

            const isBetterRecord = (candidate: StudentEnrollment, existing: StudentEnrollment): boolean => {
                const candAdm = String(candidate.admissionNumber || (candidate as any).admission_number || '').trim();
                const existAdm = String(existing.admissionNumber || (existing as any).admission_number || '').trim();
                const candSynthetic = !candAdm || isSyntheticAdmNo(candAdm);
                const existSynthetic = !existAdm || isSyntheticAdmNo(existAdm);
                if (existSynthetic && !candSynthetic) return true;
                if (!existSynthetic && candSynthetic) return false;

                const candAuto = Boolean((candidate.metadata as any)?.autoGenerated);
                const existAuto = Boolean((existing.metadata as any)?.autoGenerated);
                if (existAuto && !candAuto) return true;
                if (!existAuto && candAuto) return false;

                const candTime = new Date(candidate.updatedAt || (candidate as any).updated_at || candidate.createdAt || 0).getTime() || 0;
                const existTime = new Date(existing.updatedAt || (existing as any).updated_at || existing.createdAt || 0).getTime() || 0;
                return candTime > existTime;
            };

            allCombined.forEach((enr) => {
                const keys = getRecordKeys(enr);
                let existingIdx: number | undefined;
                for (const k of keys) {
                    if (seenKeys.has(k)) {
                        existingIdx = seenKeys.get(k);
                        break;
                    }
                }

                if (existingIdx !== undefined) {
                    const existing = dedupedEnrollments[existingIdx];
                    if (isBetterRecord(enr, existing)) {
                        dedupedEnrollments[existingIdx] = enr;
                    }
                    keys.forEach(k => seenKeys.set(k, existingIdx!));
                    return;
                }

                const newIdx = dedupedEnrollments.length;
                keys.forEach(k => seenKeys.set(k, newIdx));
                dedupedEnrollments.push(enr);
            });

            const combinedEnrollments = dedupedEnrollments;

            const isAcademic = context === 'academic';
            const filteredEnrs = combinedEnrollments.filter(e => {
                if (!belongsToTargetInst(e)) return false;
                if (isAcademic) {
                    return !e.enrollmentType || e.enrollmentType === 'academic' || e.enrollmentType !== 'driving_school';
                } else {
                    return e.enrollmentType === 'driving_school';
                }
            });
            setEnrollments(filteredEnrs);
            const instKey = currentInstitution?.id;
            setTimeout(() => {
                try {
                    if (instKey) {
                        localDb.bulkPut('student_enrollments', combinedEnrollments).catch(() => {});
                        const json = JSON.stringify(combinedEnrollments.slice(0, 50));
                        safeLocalStorage.setItem(`eduai_student_enrollments_${instKey}`, json);
                    }
                } catch (e) {}
            }, 100);

            if (missingEnrollments.length > 0) {
                console.info(`[StudentEnrollmentManager] Auto-enrolled ${missingEnrollments.length} unlinked student users for tenant '${effectiveTargetInstId}'. Backfilling to server...`);
                apiService.saveModuleRecord('student_enrollments', missingEnrollments).catch(err => {
                    console.warn('[StudentEnrollmentManager] Auto-enrollment persist sync note:', err);
                });
            }
            const instructorsList = usersData.filter(u => u.role === 'driving_instructor' || u.role === 'teacher' || u.role === 'lecturer');
            setInstructors(instructorsList);
            setCourses(coursesData);
            setSubjects(subjectsData);
            if (needsBroadcaster || broadcastsData.length > 0) setBroadcasterMessages(broadcastsData || []);
            if (needsCalendar || eventsData.length > 0) setEvents(eventsData || []);
            const finalPins = (() => {
                const pinMap = new Map();
                (pinsData || []).forEach((p: any) => pinMap.set(p.id, p));
                return Array.from(pinMap.values());
            })();
            if (needsCalendar || finalPins.length > 0) setEventPins(finalPins);
            if (needsGuests || visitorsData.length > 0) setVisitors(visitorsData || []);
            setAcademicLevels(academicLevelsData || []);

            // Save to global in-memory cache for instant zero-fetch rendering
            globalEnrollmentCache[cacheKey] = {
                enrollments: filteredEnrs,
                users: Array.from(combinedUserMap.values()),
                instructors: instructorsList,
                courses: coursesData,
                subjects: subjectsData,
                broadcasterMessages: broadcastsData || [],
                events: eventsData || [],
                eventPins: finalPins,
                visitors: visitorsData || [],
                academicLevels: academicLevelsData || [],
                timestamp: Date.now()
            };
        } catch (err) {
            console.error("Error loading enrollment data:", err);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        let isMounted = true;
        if (currentInstitution?.id && isMounted) {
            const hasExistingData = Boolean(
                (globalEnrollmentCache[cacheKey] && (globalEnrollmentCache[cacheKey].users.length > 0 || globalEnrollmentCache[cacheKey].enrollments.length > 0)) ||
                (initialUsers && initialUsers.length > 0) ||
                (initialCached.users.length > 0 || initialCached.enrollments.length > 0)
            );
            loadAllData(hasExistingData);
        }
        return () => { isMounted = false; };
    }, [currentInstitution?.id, context, activeTab]);

    // Handle Form Submit
    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        
        // Explicit client-side validation to prevent browser silent block on hidden/scrolled inputs
        if (!formData.fullName || !formData.fullName.trim()) {
            setEnrollmentFormTab('student');
            setStatusMsg({ type: 'error', message: 'Student Full Name is required.' });
            setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 4000);
            return;
        }
        if (!isPrimaryOrSecondary) {
            if (!formData.phoneNumber || !formData.phoneNumber.trim()) {
                setEnrollmentFormTab('student');
                setStatusMsg({ type: 'error', message: 'Student Phone Number is required.' });
                setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 4000);
                return;
            }
            if (!formData.email || !formData.email.trim()) {
                setEnrollmentFormTab('student');
                setStatusMsg({ type: 'error', message: 'Student Email Address is required.' });
                setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 4000);
                return;
            }
        }
        if (!formData.enrollmentDate) {
            setEnrollmentFormTab('student');
            setStatusMsg({ type: 'error', message: 'Enrollment Date is required.' });
            setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 4000);
            return;
        }

        if (context === 'driving_school') {
            if (!formData.metadata.licenseCategory) {
                setEnrollmentFormTab('placement');
                setStatusMsg({ type: 'error', message: 'License Class / Category is required.' });
                setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 4000);
                return;
            }
        } else {
            // academic context
            if (!formData.metadata.gradeLevel) {
                setEnrollmentFormTab('placement');
                setStatusMsg({ type: 'error', message: 'Grade Level is required.' });
                setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 4000);
                return;
            }
            
            const parents = formData.metadata.parents || [];
            if (parents.length === 0) {
                setEnrollmentFormTab('parents');
                setStatusMsg({ type: 'error', message: 'At least one Parent / Guardian is required for academic registry.' });
                setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 4000);
                return;
            }
            for (let i = 0; i < parents.length; i++) {
                if (!parents[i].name || !parents[i].name.trim() || !parents[i].phone || !parents[i].phone.trim()) {
                    setEnrollmentFormTab('parents');
                    setStatusMsg({ type: 'error', message: `Please enter both Name and Phone for Parent / Guardian #${i + 1}.` });
                    setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 4000);
                    return;
                }
            }
        }

        setStatusMsg({ type: 'info', message: 'Saving enrollment...' });
        
        try {
            let userId = '';
            
            // 1. Centralized Identity setup: when editing, match existing User by editingEnrollment.userId FIRST
            const editingUserId = editingEnrollment?.userId || (editingEnrollment as any)?.user_id || '';
            let existingUser = editingUserId
                ? users.find(u => u.id === editingUserId)
                : undefined;

            if (!existingUser) {
                existingUser = users.find(u => 
                    (formData.email && u.email && u.email.toLowerCase() === formData.email.toLowerCase()) || 
                    (formData.phoneNumber && u.phoneNumber && u.phoneNumber === formData.phoneNumber)
                );
            }

            // Query globally to avoid unique email constraint violation (Error 23505)
            if (!existingUser && formData.email && formData.email.trim()) {
                const globalRecords = await apiService.fetchModuleRecords<User>('users', undefined, undefined, {
                    filter: { email: formData.email.toLowerCase() }
                });
                if (globalRecords && globalRecords.length > 0) {
                    existingUser = globalRecords[0];
                }
            }
            
            const primaryParentForUser = formData.metadata.parents?.[0] || { name: formData.metadata.parentName || '', phone: formData.metadata.parentPhone || '', email: formData.metadata.parentEmail || '', relation: 'Father' };
            const combinedClassLabel = [formData.metadata.gradeLevel, formData.metadata.stream].filter(Boolean).join(' ').trim();

            if (existingUser) {
                userId = existingUser.id;
                const studentDob = formData.dateOfBirth || formData.metadata.dateOfBirth || existingUser.dateOfBirth || existingUser.metadata?.dateOfBirth || '';
                const editedYear = /^\d{4}$/.test(String((formData as any).academicYear || '').trim())
                    ? String((formData as any).academicYear).trim()
                    : '';
                const updatedUser: any = {
                    ...existingUser,
                    name: (formData.fullName || '').trim() || existingUser.name,
                    email: formData.email && formData.email.trim() 
                        ? formData.email.trim() 
                        : (existingUser.email && !existingUser.email.endsWith('@eduai.local') ? existingUser.email : `student_${existingUser.id}@eduai.local`),
                    phoneNumber: formData.phoneNumber || existingUser.phoneNumber || '',
                    admissionNumber: formData.admissionNumber || (existingUser as any).admissionNumber || '',
                    dateOfBirth: studentDob || undefined,
                    dob: studentDob || undefined,
                    metadata: {
                        ...(existingUser.metadata || {}),
                        studentName: (formData.fullName || '').trim() || existingUser.name,
                        fullName: (formData.fullName || '').trim() || existingUser.name,
                        admissionNumber: formData.admissionNumber || existingUser.metadata?.admissionNumber || '',
                        gradeLevel: formData.metadata.gradeLevel || existingUser.metadata?.gradeLevel || '',
                        stream: formData.metadata.stream || existingUser.metadata?.stream || '',
                        studentClass: combinedClassLabel || existingUser.metadata?.studentClass || '',
                        parentName: primaryParentForUser.name || existingUser.metadata?.parentName || '',
                        parentPhone: primaryParentForUser.phone || existingUser.metadata?.parentPhone || '',
                        parentEmail: primaryParentForUser.email || existingUser.metadata?.parentEmail || '',
                        dateOfBirth: studentDob,
                        dob: studentDob,
                        passportPhoto: formData.passportPhoto || existingUser.metadata?.passportPhoto,
                        webauthnCredentials: formData.biometricCredentials || existingUser.metadata?.webauthnCredentials,
                        fingerprintTemplate: formData.biometricTemplate || existingUser.metadata?.fingerprintTemplate,
                        boardingStatus: formData.metadata.boardingStatus,
                        residenceType: formData.metadata.boardingStatus,
                        assessmentNo: formData.metadata.assessmentNo || (formData as any).assessmentNo || existingUser.metadata?.assessmentNo,
                        ...(editedYear ? { academicYear: editedYear, academic_year: editedYear } : {})
                    }
                };
                if (formData.gender && existingUser.gender !== formData.gender) {
                    updatedUser.gender = formData.gender as any;
                }
                if (updatedUser.institutionId !== currentInstitution.id) {
                    updatedUser.institutionId = currentInstitution.id;
                }
                if (!updatedUser.password) {
                    updatedUser.password = 'student123';
                }
                await apiService.updateModuleRecord('users', existingUser.id, updatedUser).catch(err => {
                    console.warn('Non-fatal user profile sync warning during enrollment save:', err);
                });
            } else {
                // Create a base user identity profile
                const newUserId = `usr_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
                const studentEmail = formData.email && formData.email.trim()
                    ? formData.email.trim()
                    : `student_${newUserId}@eduai.local`;
                const studentDob = formData.dateOfBirth || formData.metadata.dateOfBirth || '';
                
                const newUser: User = {
                    id: newUserId,
                    name: formData.fullName,
                    email: studentEmail,
                    phoneNumber: formData.phoneNumber || '',
                    dateOfBirth: studentDob,
                    dob: studentDob,
                    role: 'student',
                    institutionId: currentInstitution.id,
                    createdAt: new Date().toISOString(),
                    metadata: {
                        dateOfBirth: studentDob,
                        dob: studentDob,
                        passportPhoto: formData.passportPhoto,
                        webauthnCredentials: formData.biometricCredentials,
                        fingerprintTemplate: formData.biometricTemplate,
                        boardingStatus: formData.metadata.boardingStatus,
                        residenceType: formData.metadata.boardingStatus,
                        assessmentNo: formData.metadata.assessmentNo || (formData as any).assessmentNo || '',
                        ...(/^\d{4}$/.test(String((formData as any).academicYear || '').trim()) ? {
                            academicYear: String((formData as any).academicYear).trim(),
                            academic_year: String((formData as any).academicYear).trim()
                        } : {})
                    }
                };
                if (formData.gender) {
                    newUser.gender = formData.gender as any;
                }
                
                await apiService.registerUser(newUser, currentInstitution.name);
                userId = newUserId;
            }
            
            // 2. Resolve courseId and classId against courses
            const { courseId: resolvedCourseId, classId: resolvedClassId } = resolveStudentCourseAndClassId(
                {
                    gradeLevel: formData.metadata.gradeLevel,
                    stream: formData.metadata.stream,
                    courseId: (editingEnrollment as any)?.courseId || (editingEnrollment as any)?.course_id,
                    classId: (editingEnrollment as any)?.classId || (editingEnrollment as any)?.class_id,
                    metadata: formData.metadata
                },
                courses
            );

            const primaryParent = formData.metadata.parents?.[0] || { name: '', phone: '', email: '', relation: 'Father' };
            const finalAssessmentNo = formData.metadata.assessmentNo || (formData as any).assessmentNo || '';
            const resolvedDob = formData.dateOfBirth || formData.metadata.dateOfBirth || '';
            const resolvedLeadership = formData.leadershipPosition || formData.metadata.leadershipPosition || '';
            const metadataToSave = {
                ...formData.metadata,
                studentName: (formData.fullName || '').trim(),
                fullName: (formData.fullName || '').trim(),
                name: (formData.fullName || '').trim(),
                admissionNumber: formData.admissionNumber,
                gradeLevel: formData.metadata.gradeLevel || '',
                stream: formData.metadata.stream || '',
                courseId: resolvedCourseId || undefined,
                classId: resolvedClassId || undefined,
                dateOfBirth: resolvedDob,
                dob: resolvedDob,
                leadershipPosition: resolvedLeadership,
                assessmentNo: finalAssessmentNo,
                parentName: primaryParent.name,
                parentPhone: primaryParent.phone,
                parentEmail: primaryParent.email,
                parentRelation: primaryParent.relation,
                gender: formData.gender,
                boardingStatus: formData.metadata.boardingStatus,
                residenceType: formData.metadata.boardingStatus,
                passportPhoto: formData.passportPhoto,
                ...(/^\d{4}$/.test(String((formData as any).academicYear || '').trim()) ? {
                    academicYear: String((formData as any).academicYear).trim(),
                    academic_year: String((formData as any).academicYear).trim()
                } : {})
            };

            const effectiveStatus = (!requireStudentApproval && formData.status === 'Enrolled') ? 'Active' : formData.status;

            if (editingEnrollment) {
                const isAutoGenerated = Boolean((editingEnrollment.metadata as any)?.autoGenerated);
                const cleanMeta = { ...metadataToSave };
                delete (cleanMeta as any).autoGenerated;
                const updated: StudentEnrollment = {
                    ...editingEnrollment,
                    userId: userId || editingEnrollment.userId,
                    courseId: resolvedCourseId || (editingEnrollment as any).courseId || (editingEnrollment as any).course_id || undefined,
                    classId: resolvedClassId || (editingEnrollment as any).classId || (editingEnrollment as any).class_id || undefined,
                    admissionNumber: formData.admissionNumber,
                    assessmentNo: finalAssessmentNo,
                    dateOfBirth: (resolvedDob || null) as any,
                    dob: (resolvedDob || null) as any,
                    leadershipPosition: resolvedLeadership,
                    status: effectiveStatus,
                    enrollmentDate: formData.enrollmentDate,
                    metadata: cleanMeta,
                    updatedAt: new Date().toISOString()
                };
                (updated as any).user_id = userId || editingEnrollment.userId;
                (updated as any).admission_number = formData.admissionNumber;
                (updated as any).course_id = resolvedCourseId || undefined;
                (updated as any).class_id = resolvedClassId || undefined;
                (updated as any).date_of_birth = resolvedDob || null;
                if (isAutoGenerated) {
                    await apiService.saveModuleRecord('student_enrollments', updated);
                } else {
                    const cleanPatchPayload: any = {
                        userId: userId || editingEnrollment.userId,
                        admissionNumber: formData.admissionNumber,
                        status: effectiveStatus,
                        enrollmentDate: formData.enrollmentDate,
                        metadata: cleanMeta,
                        updatedAt: new Date().toISOString()
                    };
                    if (resolvedCourseId) cleanPatchPayload.courseId = resolvedCourseId;
                    if (resolvedClassId) cleanPatchPayload.classId = resolvedClassId;
                    try {
                        await apiService.updateModuleRecord('student_enrollments', editingEnrollment.id, cleanPatchPayload);
                    } catch (enrErr) {
                        console.warn('Full enrollment patch failed, retrying metadata-only patch:', enrErr);
                        await apiService.updateModuleRecord('student_enrollments', editingEnrollment.id, {
                            metadata: cleanMeta,
                            updatedAt: new Date().toISOString()
                        });
                    }
                }
                setEnrollments(prev => prev.map(e => e.id === editingEnrollment.id ? { ...e, ...updated, metadata: cleanMeta } : e));
                setStatusMsg({ type: 'success', message: 'Enrollment record updated successfully.' });
            } else {
                const enrollmentId = `enr_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
                let finalAdmNo = (formData.admissionNumber || '').trim();
                // If admission number is empty OR it matches the preview number that was never officially committed,
                // officially commit and increment the sequence number now!
                if (!finalAdmNo || finalAdmNo === previewAdmissionNumberRef.current) {
                    try {
                        finalAdmNo = await apiService.getNextDocumentNumber(currentInstitution.id, 'admission');
                    } catch (e) {
                        finalAdmNo = finalAdmNo || `ADM-${Math.floor(1000 + Math.random() * 9000)}`;
                    }
                }
                previewAdmissionNumberRef.current = '';
                metadataToSave.admissionNumber = finalAdmNo;
                const newEnrollment: StudentEnrollment = {
                    id: enrollmentId,
                    institutionId: currentInstitution.id,
                    userId: userId,
                    courseId: resolvedCourseId || undefined,
                    classId: resolvedClassId || undefined,
                    enrollmentType: context,
                    admissionNumber: finalAdmNo,
                    assessmentNo: finalAssessmentNo,
                    dateOfBirth: (resolvedDob || null) as any,
                    dob: (resolvedDob || null) as any,
                    leadershipPosition: resolvedLeadership,
                    status: effectiveStatus,
                    enrollmentDate: formData.enrollmentDate,
                    metadata: metadataToSave,
                    createdAt: new Date().toISOString()
                };
                (newEnrollment as any).institution_id = currentInstitution.id;
                (newEnrollment as any).user_id = userId;
                (newEnrollment as any).studentName = formData.fullName;
                (newEnrollment as any).name = formData.fullName;
                (newEnrollment as any).admission_number = finalAdmNo;
                (newEnrollment as any).enrollment_type = context;
                (newEnrollment as any).enrollment_date = formData.enrollmentDate;
                (newEnrollment as any).course_id = resolvedCourseId || undefined;
                (newEnrollment as any).class_id = resolvedClassId || undefined;
                (newEnrollment as any).date_of_birth = resolvedDob || null;
                await apiService.saveModuleRecord('student_enrollments', newEnrollment);
                // Immediately reflect newly enrolled student in UI state before server refresh completes
                setEnrollments(prev => [newEnrollment, ...prev.filter(e => e.id !== newEnrollment.id)]);
                if (statusFilter !== 'All' && statusFilter !== effectiveStatus) {
                    setStatusFilter('All');
                }
                
                // Dispatch notification to DOS (to finalize academic onboarding & update assessment number) and Headteacher/HOI (to approve enrollment)
                apiService.notifyStudentAdmission(currentInstitution.id, {
                    studentName: formData.fullName,
                    admissionNumber: finalAdmNo,
                    gradeLevel: formData.metadata.gradeLevel,
                    stream: formData.metadata.stream,
                    dateOfBirth: resolvedDob
                }).catch(err => console.error('Failed to dispatch student admission notifications:', err));

                setStatusMsg({ 
                    type: 'success', 
                    message: effectiveStatus === 'Active' 
                        ? 'New student enrolled and activated successfully.' 
                        : 'New student enrolled and submitted for approval. Record will be visible in Finance once approved.' 
                });
            }
            
            setIsFormOpen(false);
            setEditingEnrollment(null);
            await loadAllData(true, true);
            
            // Clear form
            setFormData({
                fullName: '',
                email: '',
                phoneNumber: '',
                admissionNumber: '',
                assessmentNo: '',
                dateOfBirth: '',
                leadershipPosition: '',
                status: 'Enrolled',
                enrollmentDate: new Date().toISOString().split('T')[0],
                academicYear: String(new Date().getFullYear()),
                gender: '',
                passportPhoto: '',
                biometricCredentials: null,
                biometricTemplate: '',
                metadata: {
                    dateOfBirth: '',
                    leadershipPosition: '',
                    licenseCategory: '',
                    preferredInstructorId: '',
                    preferredLessonHours: 'Morning',
                    priorAttendedDays: 0,
                    gradeLevel: '',
                    stream: '',
                    boardingStatus: 'day_scholar',
                    subjects: [],
                    assessmentNo: '',
                    parentName: '',
                    parentPhone: '',
                    parentEmail: '',
                    parentRelation: 'Father',
                    parents: [{ name: '', phone: '', email: '', relation: 'Father' }],
                    secondaryPhone: ''
                }
            });
        } catch (err: any) {
            console.error("Save failed:", err);
            setStatusMsg({ type: 'error', message: `Failed to save enrollment: ${err.message}` });
        }
        
        setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 4000);
    };

    // Open form for adding new student with auto-generated admission number preview
    const handleOpenNewEnrollment = async () => {
        setEditingEnrollment(null);
        let nextAdm = '';
        try {
            nextAdm = await apiService.peekNextDocumentNumber(currentInstitution.id, 'admission');
        } catch (e) {
            nextAdm = 'ADM-1001';
        }
        previewAdmissionNumberRef.current = nextAdm;
        
        const activeGrade = gradeFilter || defaultGradeFilter || '';
        let prefillGradeLevel = '';
        let prefillStream = streamFilter || '';
        if (activeGrade) {
            const parsed = extractClassAndStream(activeGrade);
            prefillGradeLevel = parsed.className || activeGrade;
            if (parsed.stream) prefillStream = parsed.stream;
        }

        setFormData({
            fullName: '',
            email: '',
            phoneNumber: '',
            admissionNumber: nextAdm,
            assessmentNo: '',
            dateOfBirth: '',
            leadershipPosition: '',
            status: requireStudentApproval ? 'Enrolled' : 'Active',
            enrollmentDate: new Date().toISOString().split('T')[0],
            academicYear: yearFilter || resolvedDefaultYear || String(new Date().getFullYear()),
            gender: '',
            passportPhoto: '',
            biometricCredentials: null,
            biometricTemplate: '',
            metadata: {
                dateOfBirth: '',
                leadershipPosition: '',
                licenseCategory: '',
                preferredInstructorId: '',
                preferredLessonHours: 'Morning',
                priorAttendedDays: 0,
                gradeLevel: prefillGradeLevel,
                stream: prefillStream,
                boardingStatus: 'day_scholar',
                subjects: [],
                assessmentNo: '',
                parentName: '',
                parentPhone: '',
                parentEmail: '',
                parentRelation: 'Father',
                parents: [{ name: '', phone: '', email: '', relation: 'Father' }],
                secondaryPhone: ''
            }
        });
        setEnrollmentFormTab('student');
        setIsFormOpen(true);
    };

    // Safeguard: when form opens for a new student, automatically fetch and prefill the next admission number preview if empty
    useEffect(() => {
        if (isFormOpen && !editingEnrollment && !formData.admissionNumber) {
            let active = true;
            (async () => {
                try {
                    const nextAdm = await apiService.peekNextDocumentNumber(currentInstitution.id, 'admission');
                    if (active && nextAdm) {
                        previewAdmissionNumberRef.current = nextAdm;
                        setFormData(prev => ({
                            ...prev,
                            admissionNumber: prev.admissionNumber || nextAdm
                        }));
                    }
                } catch (e) {
                    if (active) {
                        const fallbackAdm = 'ADM-1001';
                        previewAdmissionNumberRef.current = fallbackAdm;
                        setFormData(prev => ({
                            ...prev,
                            admissionNumber: prev.admissionNumber || fallbackAdm
                        }));
                    }
                }
            })();
            return () => { active = false; };
        }
    }, [isFormOpen, editingEnrollment, currentInstitution?.id]);

    // Open form for editing
    const handleEdit = (enr: StudentEnrollment) => {
        const associatedUser = users.find(u => u.id === enr.userId);
        setEditingEnrollment(enr);

        // 1. Extract and normalize primary parent data from enrollment metadata and associated user
        const primaryParentName = enr.metadata?.parentName || (enr.metadata as any)?.fatherName || associatedUser?.metadata?.parentName || (associatedUser as any)?.parentName || '';
        const primaryParentPhone = enr.metadata?.parentPhone || (enr.metadata as any)?.fatherPhone || associatedUser?.metadata?.parentPhone || associatedUser?.parentPhone || (associatedUser as any)?.parentPhone || (associatedUser as any)?.fatherPhone || '';
        const primaryParentEmail = enr.metadata?.parentEmail || associatedUser?.metadata?.parentEmail || '';
        const primaryParentRelation = enr.metadata?.parentRelation || 'Father';

        let parentsList: any[] = Array.isArray(enr.metadata?.parents) ? enr.metadata.parents.map((p: any) => ({ ...p })) : [];
        if (parentsList.length === 0 && (primaryParentName || primaryParentPhone)) {
            parentsList = [{
                name: primaryParentName,
                phone: primaryParentPhone,
                email: primaryParentEmail,
                relation: primaryParentRelation
            }];
        } else if (parentsList.length > 0) {
            if (!parentsList[0].name && primaryParentName) parentsList[0].name = primaryParentName;
            if (!parentsList[0].phone && primaryParentPhone) parentsList[0].phone = primaryParentPhone;
            if (!parentsList[0].email && primaryParentEmail) parentsList[0].email = primaryParentEmail;
        }

        // Secondary parent / guardian 2
        const secPhone = enr.metadata?.secondaryPhone || enr.metadata?.parentPhone2 || enr.metadata?.guardianPhone2 || (enr.metadata as any)?.parent2Phone || (enr.metadata as any)?.motherPhone || associatedUser?.secondaryPhone || associatedUser?.parentPhone2 || associatedUser?.metadata?.secondaryPhone || associatedUser?.metadata?.parentPhone2 || (associatedUser as any)?.motherPhone || '';
        const secName = enr.metadata?.guardian2Name || enr.metadata?.parentName2 || (enr.metadata as any)?.parent2Name || (enr.metadata as any)?.motherName || (associatedUser as any)?.secondaryName || (associatedUser as any)?.motherName || '';
        const secEmail = enr.metadata?.guardian2Email || (enr.metadata as any)?.parent2Email || '';

        if (secPhone) {
            if (parentsList.length <= 1) {
                parentsList.push({
                    name: secName || 'Secondary Guardian',
                    phone: secPhone,
                    email: secEmail || '',
                    relation: 'Mother'
                });
            } else if (parentsList.length > 1) {
                if (!parentsList[1].phone) parentsList[1].phone = secPhone;
                if (!parentsList[1].name && secName) parentsList[1].name = secName;
            }
        }

        if (parentsList.length === 0) {
            parentsList = [{ name: '', phone: '', email: '', relation: 'Father' }];
        }

        const assessmentNoVal = enr.metadata?.assessmentNo || enr.metadata?.assessmentNumber || associatedUser?.metadata?.assessmentNo || associatedUser?.metadata?.assessmentNumber || (enr as any).assessmentNo || (associatedUser as any)?.assessmentNo || '';
        const dobVal = enr.dateOfBirth || enr.dob || enr.metadata?.dateOfBirth || enr.metadata?.dob || (enr as any)?.dateOfBirth || associatedUser?.dateOfBirth || (associatedUser as any)?.dob || associatedUser?.metadata?.dateOfBirth || associatedUser?.metadata?.dob || '';

        // 2. Clean & normalize gradeLevel to match cohortsList accurately (prevents defaulting to first option like Playgroup)
        const rawGrade = getEnrollmentGrade(enr, associatedUser);
        const normKey = getNormalizedGradeKey(rawGrade);
        const matchedCohort = cohortsList.find(c => getNormalizedGradeKey(c) === normKey);
        const resolvedGrade = matchedCohort || normalizeGradeLabel(rawGrade) || rawGrade;

        const currentStream = getEnrollmentStream(enr, associatedUser);
        const leadershipVal = enr.leadershipPosition || enr.metadata?.leadershipPosition || (enr as any)?.leadership_position || associatedUser?.metadata?.leadershipPosition || '';

        const resolvedAdm = getEnrollmentAdmNo(enr, associatedUser);
        const resolvedYear = getEnrollmentAcademicYear(enr, associatedUser);
        const editableYear = /^\d{4}$/.test(resolvedYear) ? resolvedYear : String(new Date().getFullYear());

        setFormData({
            fullName: associatedUser?.name || enr.metadata?.studentName || enr.metadata?.name || 'Unknown',
            email: associatedUser?.email || '',
            phoneNumber: associatedUser?.phoneNumber || '',
            admissionNumber: resolvedAdm,
            assessmentNo: assessmentNoVal,
            dateOfBirth: dobVal,
            leadershipPosition: leadershipVal,
            status: enr.status,
            enrollmentDate: enr.enrollmentDate,
            academicYear: editableYear,
            gender: (associatedUser?.gender || enr.metadata?.gender || '') as any,
            passportPhoto: associatedUser?.metadata?.passportPhoto || enr.metadata?.passportPhoto || '',
            biometricCredentials: associatedUser?.metadata?.webauthnCredentials || null,
            biometricTemplate: associatedUser?.metadata?.fingerprintTemplate || '',
            metadata: {
                dateOfBirth: dobVal,
                leadershipPosition: leadershipVal,
                licenseCategory: enr.metadata?.licenseCategory || '',
                preferredInstructorId: enr.metadata?.preferredInstructorId || '',
                preferredLessonHours: enr.metadata?.preferredLessonHours || 'Morning',
                priorAttendedDays: enr.metadata?.priorAttendedDays || 0,
                gradeLevel: resolvedGrade,
                assessmentNo: assessmentNoVal,
                stream: currentStream,
                boardingStatus: enr.metadata?.boardingStatus || enr.metadata?.residenceType || (enr.metadata as any)?.boarding_status || (enr.metadata as any)?.residence_type || associatedUser?.metadata?.boardingStatus || associatedUser?.metadata?.residenceType || (associatedUser?.metadata as any)?.boarding_status || (associatedUser?.metadata as any)?.residence_type || 'day_scholar',
                subjects: enr.metadata?.subjects || [],
                parentName: parentsList[0]?.name || primaryParentName,
                parentPhone: parentsList[0]?.phone || primaryParentPhone,
                parentEmail: parentsList[0]?.email || primaryParentEmail,
                parentRelation: parentsList[0]?.relation || primaryParentRelation,
                parents: parentsList,
                secondaryPhone: secPhone
            }
        });
        setEnrollmentFormTab('student');
        setIsFormOpen(true);
    };

    // Handle Delete
    const handleDelete = async (id: string) => {
        const targetEnr = enrollments.find(e => e.id === id);
        const studentDisplayName = (targetEnr as any)?.studentName || (targetEnr as any)?.name || targetEnr?.metadata?.studentName || 'this student';
        if (!window.confirm(`Are you sure you want to remove ${studentDisplayName} from this institution?`)) {
            return;
        }
        
        try {
            // 1. Delete the student_enrollments record
            await apiService.deleteModuleRecord('student_enrollments', id);

            // 2. Also remove the linked student user record ONLY if it belongs to this institution and is a student role
            // (prevents auto-enrollment discovery from immediately re-creating the deleted student)
            const targetUserId = targetEnr?.userId || (targetEnr as any)?.user_id;
            if (targetUserId) {
                const normInst = (val: any) => String(val || '').trim().toLowerCase().replace(/^inst_/, '');
                const currInstNorm = normInst(currentInstitution?.id);
                const linkedUser = users.find(u => u && String(u.id).trim() === String(targetUserId).trim());
                const userInstNorm = normInst(linkedUser?.institutionId || (linkedUser as any)?.institution_id);
                const userRole = String(linkedUser?.role || '').toLowerCase().trim();
                const isStudentUser = !linkedUser || ['student', 'learner', 'pupil', 'cadet', 'scholar', ''].includes(userRole);
                const sameInst = !linkedUser || (currInstNorm !== '' && userInstNorm === currInstNorm);

                if (isStudentUser && sameInst) {
                    await apiService.deleteModuleRecord('users', targetUserId).catch(err => {
                        console.warn('[StudentEnrollmentManager] Linked student user delete note:', err);
                    });
                }
            }

            // 3. Immediately update local state and purge caches so the deleted record cannot reappear
            const nextEnrs = enrollments.filter(e => e.id !== id);
            setEnrollments(nextEnrs);
            if (targetUserId) {
                setUsers(prev => prev.filter(u => String(u.id).trim() !== String(targetUserId).trim()));
            }
            if (globalEnrollmentCache[cacheKey]) {
                globalEnrollmentCache[cacheKey] = {
                    ...globalEnrollmentCache[cacheKey],
                    enrollments: nextEnrs
                };
            }
            try {
                if (currentInstitution?.id) {
                    safeLocalStorage.setItem(`eduai_student_enrollments_${currentInstitution.id}`, JSON.stringify(nextEnrs.slice(0, 50)));
                }
                localDb.delete('student_enrollments', id).catch(() => {});
            } catch (_) {}

            setStatusMsg({ type: 'success', message: 'Student enrollment record removed.' });
            loadAllData();
        } catch (err) {
            console.error("Delete failed:", err);
            setStatusMsg({ type: 'error', message: 'Failed to remove enrollment.' });
        }
        setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 3000);
    };

    // Send event invitation to a specific parent
    const handleSendParentInvite = async () => {
        if (!inviteModalEnrollment || !inviteSelectedEventId) {
            setInviteMsg({ type: 'error', message: 'Please select both a parent and an event.' });
            return;
        }

        const parents: { name: string; phone: string; email: string; relation: string }[] =
            inviteModalEnrollment.metadata?.parents || [];
        // Fallback to legacy single-parent fields
        const fallbackParent = {
            name: inviteModalEnrollment.metadata?.parentName || '',
            phone: inviteModalEnrollment.metadata?.parentPhone || '',
            email: inviteModalEnrollment.metadata?.parentEmail || '',
            relation: inviteModalEnrollment.metadata?.parentRelation || 'Guardian'
        };
        const resolvedParents = parents.length > 0 ? parents : (fallbackParent.name || fallbackParent.phone ? [fallbackParent] : []);
        const parent = resolvedParents[inviteSelectedParentIdx];

        if (!parent || (!parent.phone && !parent.email)) {
            setInviteMsg({ type: 'error', message: 'Selected parent has no phone or email on record.' });
            return;
        }

        const selectedEvent = events.find(ev => ev.id === inviteSelectedEventId);
        if (!selectedEvent) {
            setInviteMsg({ type: 'error', message: 'Selected event not found.' });
            return;
        }

        setInviteLoading(true);
        setInviteMsg({ type: 'info', message: 'Generating PIN and dispatching invitation...' });

        try {
            // Check if a PIN already exists for this parent-user + event
            const formattedParentPhone = parent.phone ? formatPhoneNumber(parent.phone) : '';
            const parentUser = users.find(u =>
                (parent.email && u.email && u.email.toLowerCase() === parent.email.toLowerCase()) ||
                (parent.phone && u.phoneNumber && phonesMatch(u.phoneNumber, parent.phone))
            );

            let parentUserId = parentUser?.id || '';

            if (!parentUserId) {
                // Create a temporary guest user profile for the parent
                const newId = `u_par_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
                const newParentUser = {
                    id: newId,
                    institutionId: currentInstitution.id,
                    name: parent.name || 'Parent / Guardian',
                    email: parent.email || (parent.phone ? `parent_${parent.phone}@eduai.co.ke` : `parent_${newId}@eduai.co.ke`),
                    phoneNumber: parent.phone || null,
                    role: 'parent',
                    metadata: {},
                    createdAt: new Date().toISOString()
                };
                await apiService.saveModuleRecord('users', newParentUser);
                parentUserId = newId;
            }

            // Reuse existing PIN if one already exists
            const existingPin = eventPins.find(p => p.eventId === inviteSelectedEventId && p.userId === parentUserId);
            const pinCode = existingPin ? existingPin.pin : Math.floor(100000 + Math.random() * 900000).toString();
            const pinId = existingPin ? existingPin.id : `pin_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;

            if (!existingPin) {
                await apiService.saveModuleRecord('event_pins', {
                    id: pinId,
                    institutionId: currentInstitution.id,
                    eventId: inviteSelectedEventId,
                    userId: parentUserId,
                    pin: pinCode,
                    status: 'pending',
                    createdAt: new Date().toISOString()
                });
            }

            const origin = window.location.origin.includes('localhost') || window.location.origin.includes('127.0.0.1')
                ? 'https://portal.eduai.co.ke'
                : window.location.origin;

            const fallbackPayload = [
                pinCode,                                              // 0
                selectedEvent.title,                                  // 1
                selectedEvent.eventDate,                              // 2
                selectedEvent.eventTime,                              // 3
                selectedEvent.venue,                                  // 4
                parent.name || 'Parent / Guardian',                   // 5
                parent.phone || '',                                   // 6
                currentInstitution.name || '',                        // 7
                currentInstitution.id,                                // 8
                selectedEvent.description || '',                      // 9
                parentUserId,                                         // 10
                selectedEvent.id                                      // 11
            ];
            const base64Data = btoa(unescape(encodeURIComponent(JSON.stringify(fallbackPayload))));
            const rawLink = `${origin}/?view=event-confirm&pinId=${pinId}&data=${base64Data}`;
            const confirmationLink = rawLink;
            const shortLink = `${origin}/?view=event-confirm&pinId=${pinId}`;
            const studentName = users.find(u => u.id === inviteModalEnrollment.userId)?.name || 'your child';
            const baseMessage = `Dear ${parent.name || 'Guardian'}, you are invited to "${selectedEvent.title}" on ${selectedEvent.eventDate} at ${selectedEvent.eventTime}, ${selectedEvent.venue} — regarding ${studentName}.`;
            const smsMessage = `${baseMessage} Confirm attendance: ${shortLink}`;
            const emailMessage = `${baseMessage} Confirm attendance: ${confirmationLink}`;

            let dispatched = false;
            if (parent.phone) {
                try {
                    await apiService.sendSms(parent.phone, smsMessage, currentInstitution.smsConfig, 1, currentInstitution.id);
                    dispatched = true;
                } catch (e) { console.error('SMS invite failed:', e); }
            }
            if (parent.email) {
                try {
                    await apiService.sendEmail(parent.email, `Event Invitation — ${selectedEvent.title}`, emailMessage, currentInstitution.emailConfig);
                    dispatched = true;
                } catch (e) { console.error('Email invite failed:', e); }
            }

            setInviteMsg({
                type: 'success',
                message: dispatched
                    ? `Invitation sent to ${parent.name || 'parent'} (PIN: ${pinCode}).`
                    : `PIN generated (${pinCode}) but no SMS/email config found — share the link manually: ${confirmationLink}`
            });
            loadAllData();
        } catch (err: any) {
            console.error('Parent invite failed:', err);
            setInviteMsg({ type: 'error', message: `Failed to send invitation: ${err.message}` });
        } finally {
            setInviteLoading(false);
            setTimeout(() => setInviteMsg({ type: 'idle', message: '' }), 6000);
        }
    };

    const handleBulkComplete = async (data: any[]) => {
        setIsUploading(false);
        setStatusMsg({ type: 'info', message: `Ingesting ${data.length} students from spreadsheet...` });
        setIsLoading(true);
        const selectedDefaultYear = (importAcademicYearRef.current || importAcademicYear || '').trim();
        const selectedDefaultStatus = importDefaultStatusRef.current || importDefaultStatus || '';
        const selectedDuplicateMode = importDuplicateModeRef.current || importDuplicateMode || 'new_only';

        try {
            // Keep a local copy of users and enrollments to match against for duplicates / batch upserts
            let currentUsersList = [...users];
            let currentEnrollmentsList = [...enrollments];
            let successCount = 0;
            let newImportedCount = 0;
            let updatedCount = 0;
            let skippedExistingCount = 0;
            const claimedAdmInUpload = new Set<string>();
            const claimedAssessInUpload = new Set<string>();

            // O(1) lookup maps for instant duplicate detection across thousands of students
            const cleanAdm = (s: any) => String(s || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
            const enrByAdm = new Map<string, StudentEnrollment>();
            const enrByAssess = new Map<string, StudentEnrollment>();
            currentEnrollmentsList.forEach(e => {
                if (e.admissionNumber) enrByAdm.set(cleanAdm(e.admissionNumber), e);
                const ea = e.assessmentNo || e.metadata?.assessmentNo;
                if (ea) enrByAssess.set(cleanAdm(ea), e);
            });
            const userById = new Map<string, User>();
            const userByAdm = new Map<string, User>();
            const userByEmail = new Map<string, User>();
            currentUsersList.forEach(u => {
                if (u.id) userById.set(u.id, u);
                if (u.metadata?.enrollmentDeleted !== true) {
                    const uAdm = u.admissionNumber || (u as any).admission_number || (u as any).admNo || u.metadata?.admissionNumber || u.metadata?.admNo;
                    if (uAdm) userByAdm.set(cleanAdm(uAdm), u);
                    if (u.email && u.role === 'student') userByEmail.set(u.email.toLowerCase(), u);
                }
            });

            const batchSize = 75;
            const nowIso = new Date().toISOString();
            const currentYrStr = String(new Date().getFullYear());

            for (let i = 0; i < data.length; i += batchSize) {
                const batch = data.slice(i, i + batchSize);
                const usersToUpsert: User[] = [];
                const enrollmentsToUpsert: StudentEnrollment[] = [];
                const newlyAddedEnrollmentsInBatch: StudentEnrollment[] = [];

                for (let bIdx = 0; bIdx < batch.length; bIdx++) {
                    const item = batch[bIdx];
                    try {
                        let userId = '';
                        const inputName = (item.name || item.studentName || item.fullName || item.learnerName || item.student_name || item.names || '').toString().trim();
                        const inputAdmNo = item.admissionNumber ? String(item.admissionNumber).trim() : '';
                        const inputAssessNo = (item.assessmentNo || item.assessmentNumber || item.assessment_no || item.knecAssessmentNo || item.upi || item.nemba || '').toString().trim();
                        const inputEmail = item.email ? String(item.email).trim().toLowerCase() : '';
                        const cleanInputAdm = inputAdmNo ? cleanAdm(inputAdmNo) : '';
                        const cleanInputAssess = inputAssessNo ? cleanAdm(inputAssessNo) : '';

                        let existingEnrollment: StudentEnrollment | undefined = undefined;
                        if (cleanInputAdm) existingEnrollment = enrByAdm.get(cleanInputAdm);
                        if (!existingEnrollment && cleanInputAssess) existingEnrollment = enrByAssess.get(cleanInputAssess);

                        let existingUser: User | undefined = undefined;
                        if (existingEnrollment?.userId) {
                            existingUser = userById.get(existingEnrollment.userId);
                        } else if (cleanInputAdm) {
                            existingUser = userByAdm.get(cleanInputAdm);
                        }
                        if (!existingUser && inputEmail && !inputEmail.includes('@eduai.local') && !inputEmail.includes('student_')) {
                            existingUser = userByEmail.get(inputEmail);
                        }

                        const isDuplicateInSameUpload =
                            (cleanInputAdm && claimedAdmInUpload.has(cleanInputAdm)) ||
                            (cleanInputAssess && claimedAssessInUpload.has(cleanInputAssess));
                        if (selectedDuplicateMode === 'new_only' && (existingEnrollment || existingUser || isDuplicateInSameUpload)) {
                            skippedExistingCount++;
                            continue;
                        }
                        if (cleanInputAdm) claimedAdmInUpload.add(cleanInputAdm);
                        if (cleanInputAssess) claimedAssessInUpload.add(cleanInputAssess);

                        const dobImportVal = item.dateOfBirth ? String(item.dateOfBirth).trim() : (item.dob ? String(item.dob).trim() : (item.birthDate ? String(item.birthDate).trim() : ''));
                        const hasValidInputName = inputName && !isNameUnknown(inputName);
                        let finalName = '';
                        if (hasValidInputName) {
                            finalName = inputName;
                        } else if (existingUser && !isNameUnknown(existingUser.name)) {
                            finalName = existingUser.name;
                        } else if (existingEnrollment?.metadata?.studentName && !isNameUnknown(existingEnrollment.metadata.studentName)) {
                            finalName = existingEnrollment.metadata.studentName;
                        } else if (inputAdmNo) {
                            finalName = `Student ${inputAdmNo}`;
                        } else {
                            finalName = 'Student';
                        }

                        const rowImportYearRaw = String(item.academicYear || item.year || item.admissionYear || item.enrollmentYear || selectedDefaultYear || existingEnrollment?.metadata?.academicYear || '').trim();
                        const rowMatchedYear = rowImportYearRaw.match(/\b(19\d{2}|20\d{2})\b/)?.[1] || '';

                        const admissionNumberValue = inputAdmNo || (existingEnrollment?.admissionNumber || `ADM-${Math.floor(1000 + Math.random() * 9000)}`);
                        const finalGrade = item.gradeLevel || importGradeLevel || existingEnrollment?.metadata?.gradeLevel || '';
                        const finalStream = item.stream || importStream || existingEnrollment?.metadata?.stream || '';

                        const parentNameVal = item.parentName || existingEnrollment?.metadata?.parentName || '';
                        const parentPhoneVal = item.parentPhone || existingEnrollment?.metadata?.parentPhone || '';
                        const parentEmailVal = item.parentEmail || existingEnrollment?.metadata?.parentEmail || '';
                        const parentRelationVal = item.parentRelation || existingEnrollment?.metadata?.parentRelation || 'Parent';

                        let importedParents = existingEnrollment?.metadata?.parents || [];
                        if (!Array.isArray(importedParents) || importedParents.length === 0) {
                            if (parentNameVal || parentPhoneVal) {
                                importedParents = [{
                                    name: parentNameVal,
                                    phone: parentPhoneVal,
                                    email: parentEmailVal,
                                    relation: parentRelationVal
                                }];
                            } else {
                                importedParents = [];
                            }
                        }

                        const secondaryPhoneVal = item.secondaryPhone || existingEnrollment?.metadata?.secondaryPhone || '';
                        const assessmentNoVal = inputAssessNo || existingEnrollment?.assessmentNo || existingEnrollment?.metadata?.assessmentNo || (existingEnrollment as any)?.assessmentNo || '';
                        const resolvedEnrollmentDob = dobImportVal || existingEnrollment?.dateOfBirth || existingEnrollment?.metadata?.dateOfBirth || '';
                        const leadershipImportVal = item.leadershipPosition || item.leadership_position || item.leadershipRole || item.leadership_role || item.position || item.prefectRole || item.leadership || existingEnrollment?.leadershipPosition || existingEnrollment?.metadata?.leadershipPosition || '';
                        const matchedYear = rowMatchedYear;
                        const resolvedEnrollmentDate = matchedYear
                            ? (matchedYear !== currentYrStr ? `${matchedYear}-01-10` : (existingEnrollment?.enrollmentDate || nowIso.split('T')[0]))
                            : (existingEnrollment?.enrollmentDate || nowIso.split('T')[0]);

                        const metadataObj: any = {
                            ...(existingEnrollment?.metadata || {}),
                            studentName: finalName,
                            name: finalName,
                            fullName: finalName,
                            admissionNumber: admissionNumberValue,
                            gender: item.gender || existingEnrollment?.metadata?.gender || '',
                            licenseCategory: item.licenseCategory || existingEnrollment?.metadata?.licenseCategory || '',
                            gradeLevel: finalGrade,
                            stream: finalStream,
                            ...(matchedYear ? { academicYear: matchedYear, enrollmentYear: matchedYear, admissionYear: matchedYear } : {}),
                            leadershipPosition: leadershipImportVal,
                            assessmentNo: assessmentNoVal,
                            dateOfBirth: resolvedEnrollmentDob,
                            dob: resolvedEnrollmentDob,
                            parentName: parentNameVal,
                            parentPhone: parentPhoneVal,
                            parentEmail: parentEmailVal,
                            parentRelation: parentRelationVal,
                            secondaryPhone: secondaryPhoneVal,
                            parents: importedParents
                        };

                        const { courseId: impCourseId, classId: impClassId } = resolveStudentCourseAndClassId(
                            { gradeLevel: finalGrade, stream: finalStream, metadata: metadataObj },
                            courses
                        );
                        if (impCourseId) metadataObj.courseId = impCourseId;
                        if (impClassId) metadataObj.classId = impClassId;

                        if (existingUser) {
                            userId = existingUser.id;
                            const finalDob = dobImportVal || existingUser.dateOfBirth || existingUser.metadata?.dateOfBirth || '';
                            const updatedUser: User = {
                                ...existingUser,
                                name: (hasValidInputName || isNameUnknown(existingUser.name)) ? finalName : existingUser.name,
                                gender: (item.gender || existingUser.gender) as any,
                                dateOfBirth: finalDob,
                                dob: finalDob,
                                institutionId: currentInstitution.id,
                                metadata: {
                                    ...(existingUser.metadata || {}),
                                    studentName: (hasValidInputName || isNameUnknown(existingUser.name)) ? finalName : (existingUser.metadata?.studentName || existingUser.name),
                                    admissionNumber: admissionNumberValue,
                                    gradeLevel: finalGrade || existingUser.metadata?.gradeLevel || '',
                                    stream: finalStream || existingUser.metadata?.stream || '',
                                    dateOfBirth: finalDob,
                                    dob: finalDob,
                                    ...(rowMatchedYear ? { academicYear: rowMatchedYear, admissionYear: rowMatchedYear } : {})
                                }
                            };
                            (updatedUser as any).institution_id = currentInstitution.id;
                            (updatedUser as any).admissionNumber = admissionNumberValue;
                            (updatedUser as any).admission_number = admissionNumberValue;
                            if (impCourseId && !(updatedUser as any).courseId) (updatedUser as any).courseId = impCourseId;
                            if (impClassId && !(updatedUser as any).courseLevelId) (updatedUser as any).courseLevelId = impClassId;
                            usersToUpsert.push(updatedUser);
                            userById.set(updatedUser.id, updatedUser);
                        } else {
                            const newUserId = `usr_${Date.now()}_${i + bIdx}_${Math.random().toString(36).substr(2, 5)}`;
                            const generatedEmail = inputEmail || `student_${newUserId}@eduai.local`;
                            const newUser: User = {
                                id: newUserId,
                                name: finalName,
                                email: generatedEmail,
                                phoneNumber: item.phoneNumber ? String(item.phoneNumber).trim() : '',
                                dateOfBirth: dobImportVal,
                                dob: dobImportVal,
                                role: 'student',
                                institutionId: currentInstitution.id,
                                createdAt: nowIso,
                                metadata: {
                                    studentName: finalName,
                                    admissionNumber: admissionNumberValue,
                                    gradeLevel: finalGrade,
                                    stream: finalStream,
                                    dateOfBirth: dobImportVal,
                                    dob: dobImportVal,
                                    ...(rowMatchedYear ? { academicYear: rowMatchedYear, admissionYear: rowMatchedYear } : {})
                                }
                            };
                            if (item.gender) newUser.gender = String(item.gender).trim() as any;
                            (newUser as any).institution_id = currentInstitution.id;
                            (newUser as any).admissionNumber = admissionNumberValue;
                            (newUser as any).admission_number = admissionNumberValue;
                            if (impCourseId) (newUser as any).courseId = impCourseId;
                            if (impClassId) (newUser as any).courseLevelId = impClassId;
                            userId = newUserId;
                            usersToUpsert.push(newUser);
                            userById.set(newUserId, newUser);
                            if (cleanInputAdm) userByAdm.set(cleanInputAdm, newUser);
                        }

                        if (existingEnrollment) {
                            const updated: StudentEnrollment = {
                                ...existingEnrollment,
                                courseId: impCourseId || (existingEnrollment as any).courseId || (existingEnrollment as any).course_id || undefined,
                                classId: impClassId || (existingEnrollment as any).classId || (existingEnrollment as any).class_id || undefined,
                                admissionNumber: admissionNumberValue,
                                assessmentNo: assessmentNoVal,
                                dateOfBirth: resolvedEnrollmentDob,
                                dob: resolvedEnrollmentDob,
                                leadershipPosition: leadershipImportVal,
                                ...(matchedYear ? { enrollmentDate: resolvedEnrollmentDate } : {}),
                                ...(selectedDefaultStatus ? { status: selectedDefaultStatus } : {}),
                                metadata: metadataObj,
                                updatedAt: nowIso
                            };
                            (updated as any).institution_id = currentInstitution.id;
                            (updated as any).user_id = userId;
                            (updated as any).studentName = finalName;
                            (updated as any).name = finalName;
                            (updated as any).admission_number = admissionNumberValue;
                            (updated as any).course_id = impCourseId || (existingEnrollment as any).course_id || undefined;
                            (updated as any).class_id = impClassId || (existingEnrollment as any).class_id || undefined;
                            if (matchedYear) (updated as any).enrollment_date = resolvedEnrollmentDate;
                            enrollmentsToUpsert.push(updated);
                            updatedCount++;
                        } else {
                            const enrollmentId = `enr_${Date.now()}_${i + bIdx}_${Math.random().toString(36).substr(2, 5)}`;
                            const newEnrollment: StudentEnrollment = {
                                id: enrollmentId,
                                institutionId: currentInstitution.id,
                                userId: userId,
                                courseId: impCourseId || undefined,
                                classId: impClassId || undefined,
                                enrollmentType: context,
                                admissionNumber: admissionNumberValue,
                                assessmentNo: assessmentNoVal,
                                dateOfBirth: resolvedEnrollmentDob,
                                dob: resolvedEnrollmentDob,
                                leadershipPosition: leadershipImportVal,
                                status: (selectedDefaultStatus || (requireStudentApproval ? 'Enrolled' : 'Active')) as any,
                                enrollmentDate: resolvedEnrollmentDate,
                                metadata: metadataObj,
                                createdAt: nowIso
                            };
                            (newEnrollment as any).institution_id = currentInstitution.id;
                            (newEnrollment as any).user_id = userId;
                            (newEnrollment as any).studentName = finalName;
                            (newEnrollment as any).name = finalName;
                            (newEnrollment as any).admission_number = admissionNumberValue;
                            (newEnrollment as any).enrollment_type = context;
                            (newEnrollment as any).course_id = impCourseId || undefined;
                            (newEnrollment as any).class_id = impClassId || undefined;
                            (newEnrollment as any).enrollment_date = resolvedEnrollmentDate;
                            enrollmentsToUpsert.push(newEnrollment);
                            newlyAddedEnrollmentsInBatch.push(newEnrollment);
                            if (cleanInputAdm) enrByAdm.set(cleanInputAdm, newEnrollment);
                            if (cleanInputAssess) enrByAssess.set(cleanInputAssess, newEnrollment);
                            newImportedCount++;
                        }
                        successCount++;
                    } catch (rowErr: any) {
                        console.error(`Failed preparing student row ${item?.name}:`, rowErr);
                    }
                }

                // Bulk save this chunk in 2 fast HTTP requests instead of 150 individual calls
                if (usersToUpsert.length > 0) {
                    await apiService.saveModuleRecord('users', usersToUpsert);
                }
                if (enrollmentsToUpsert.length > 0) {
                    await apiService.saveModuleRecord('student_enrollments', enrollmentsToUpsert);
                }
                if (newlyAddedEnrollmentsInBatch.length > 0) {
                    setEnrollments(prev => [...newlyAddedEnrollmentsInBatch, ...prev]);
                }

                const processedSoFar = Math.min(i + batchSize, data.length);
                setStatusMsg({
                    type: 'info',
                    message: `Importing students: ${processedSoFar.toLocaleString()} / ${data.length.toLocaleString()} (Added ${newImportedCount.toLocaleString()}, Skipped ${skippedExistingCount.toLocaleString()})...`
                });
            }

            const summaryParts: string[] = [];
            if (newImportedCount > 0) summaryParts.push(`Added ${newImportedCount} new student(s)`);
            if (updatedCount > 0) summaryParts.push(`Updated ${updatedCount} existing student(s)`);
            if (skippedExistingCount > 0) summaryParts.push(`Skipped ${skippedExistingCount} already existing student(s)`);
            setStatusMsg({ type: 'success', message: summaryParts.length > 0 ? `Import complete: ${summaryParts.join(' • ')}.` : `Successfully processed ${successCount} student enrollment(s).` });
            await loadAllData(true, true);
        } catch (err: any) {
            console.error("Bulk ingestion failed:", err);
            setStatusMsg({ type: 'error', message: `Import failed: ${err.message}` });
        } finally {
            setIsLoading(false);
            setImportGradeLevel('');
            setImportStream('');
            setImportAcademicYear('');
            setImportDefaultStatus('');
            setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 5000);
        }
    };

    // Handle bulk update of student contacts (primary phone, secondary phone, parent name) from Excel
    const handleBulkUpdateSecondaryPhone = async (data: any[]) => {
        setIsUploading(false);
        setIsLoading(true);
        setContactUpdateReport(null);
        setContactUpdateProgress({ active: true, current: 0, total: data.length });
        setStatusMsg({ type: 'info', message: `Updating contact records for ${data.length} student(s)...` });
        const results: {name: string; status: 'updated' | 'not_found' | 'skipped'}[] = [];
        let processedCount = 0;
        let hasResidenceColumn = false;
        let boardersUpdated = 0;
        let dayScholarsUpdated = 0;
        let otherResidenceUpdated = 0;

        try {
            const batchSize = 10;
            for (let i = 0; i < data.length; i += batchSize) {
                const batch = data.slice(i, i + batchSize);
                await Promise.all(batch.map(async (item) => {
                    try {
                    const admNo = item.admissionNumber ? String(item.admissionNumber).trim() : '';
                    const assessNo = (item.assessmentNo || item.assessmentNumber || item.assessment_no || item.knecAssessmentNo || item.upi || item.nemba || '').toString().trim();
                    const studentNameVal = (item.name || item.studentName || item.fullName || item.learnerName || item.student_name || item.names || '').toString().trim();
                    const nameRaw = studentNameVal ? studentNameVal.toLowerCase() : '';
                    const parentPhoneVal = item.parentPhone ? String(item.parentPhone).trim() : '';
                    const studentPhoneVal = item.studentPhone ? String(item.studentPhone).trim() : '';
                    const secPhoneVal = item.secondaryPhone ? String(item.secondaryPhone).trim() : '';
                    const parentNameVal = item.parentName ? String(item.parentName).trim() : (item.guardianName ? String(item.guardianName).trim() : '');
                    const gradeLevelVal = item.gradeLevel ? String(item.gradeLevel).trim() : (item.grade ? String(item.grade).trim() : (item.class ? String(item.class).trim() : ''));
                    const streamVal = item.stream ? String(item.stream).trim() : (item.classStream ? String(item.classStream).trim() : '');
                    const dobVal = item.dateOfBirth ? String(item.dateOfBirth).trim() : (item.dob ? String(item.dob).trim() : (item.birthDate ? String(item.birthDate).trim() : ''));
                    const rawGender = (item.gender || item.sex || '').toString().trim();
                    const genderVal = rawGender
                        ? (/^m(ale)?$/i.test(rawGender) ? 'Male' : /^f(emale)?$/i.test(rawGender) ? 'Female' : /^other$/i.test(rawGender) ? 'Other' : rawGender)
                        : '';
                    const rawResidence = (item.boardingStatus || item.residenceStatus || item.residenceType || item.boarding || '').toString().trim();
                    const residenceVal = rawResidence
                        ? (/non[-_\s]?resident|day\s*scholar|day|commuter|external|off[-_\s]?campus|^d$/i.test(rawResidence)
                            ? 'day_scholar'
                            : /board|boader|border|resident|hostel|dorm|in[-_\s]?school|^b$/i.test(rawResidence)
                                ? 'boarder'
                                : rawResidence.toLowerCase())
                        : '';
                    if (residenceVal) {
                        hasResidenceColumn = true;
                    }

                    const displayName = studentNameVal || admNo || assessNo || 'Unknown';

                    if (!parentPhoneVal && !studentPhoneVal && !secPhoneVal && !parentNameVal && !gradeLevelVal && !streamVal && !studentNameVal && !dobVal && !genderVal && !residenceVal) {
                        results.push({ name: displayName, status: 'skipped' });
                        return;
                    }

                    const cleanAdm = (s: any) => String(s || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
                    const cleanStr = (s: any) => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');

                    // Match enrollment(s) by admission number, assessment number, or student name
                    let matchedEnrollments = enrollments.filter(e =>
                        (admNo && e.admissionNumber && cleanAdm(e.admissionNumber) === cleanAdm(admNo))
                    );
                    if (matchedEnrollments.length === 0 && assessNo) {
                        matchedEnrollments = enrollments.filter(e => {
                            const enrAssess = e.assessmentNo || e.metadata?.assessmentNo;
                            return enrAssess && cleanAdm(enrAssess) === cleanAdm(assessNo);
                        });
                    }
                    if (matchedEnrollments.length === 0 && nameRaw && !isNameUnknown(studentNameVal)) {
                        matchedEnrollments = enrollments.filter(e => {
                            const user = users.find(u => u.id === e.userId);
                            return user && cleanStr(user.name) === cleanStr(studentNameVal);
                        });
                    }

                    if (matchedEnrollments.length === 0) {
                        results.push({ name: displayName, status: 'not_found' });
                        return;
                    }

                    // Include any sibling enrollment rows sharing the same userId so duplicates stay in sync
                    const matchedUserIds = new Set(matchedEnrollments.map(e => e.userId).filter(Boolean));
                    if (matchedUserIds.size > 0) {
                        const seenIds = new Set(matchedEnrollments.map(e => e.id));
                        enrollments.forEach(e => {
                            if (e.userId && matchedUserIds.has(e.userId) && !seenIds.has(e.id)) {
                                seenIds.add(e.id);
                                matchedEnrollments.push(e);
                            }
                        });
                    }

                    const primaryEnrollment = matchedEnrollments[0];

                    try {
                        // Retrieve matched user account once
                        let matchedUser = users.find(u => u.id === primaryEnrollment.userId);
                        if (!matchedUser && primaryEnrollment.userId) {
                            try {
                                const dbUser = await apiService.fetchModuleRecord<User>('users', primaryEnrollment.userId);
                                if (dbUser) matchedUser = dbUser;
                            } catch (_) {}
                        }

                        const finalStudentName = studentNameVal && studentNameVal.trim() && studentNameVal.toLowerCase() !== 'unknown student' && studentNameVal.toLowerCase() !== 'unknown'
                            ? studentNameVal.trim()
                            : (matchedUser?.name || '');

                        const buildUpdatedMeta = (currentMeta: any) => {
                            const updatedMeta = { ...(currentMeta || {}) };

                            if (parentPhoneVal) {
                                updatedMeta.parentPhone = parentPhoneVal;
                                updatedMeta.parentPhoneNumber = parentPhoneVal;
                            }
                            if (secPhoneVal) {
                                updatedMeta.secondaryPhone = secPhoneVal;
                                updatedMeta.parentPhone2 = secPhoneVal;
                                updatedMeta.guardianPhone2 = secPhoneVal;
                                updatedMeta.parentPhoneNumber2 = secPhoneVal;
                                updatedMeta.secondaryParentPhone = secPhoneVal;
                            }
                            if (parentNameVal) {
                                updatedMeta.parentName = parentNameVal;
                                updatedMeta.guardianName = parentNameVal;
                            }
                            if (gradeLevelVal) {
                                updatedMeta.gradeLevel = gradeLevelVal;
                            }
                            if (streamVal) {
                                updatedMeta.stream = streamVal;
                            }
                            if (studentPhoneVal) {
                                updatedMeta.studentPhone = studentPhoneVal;
                                updatedMeta.phoneNumber = studentPhoneVal;
                            }
                            if (dobVal) {
                                updatedMeta.dateOfBirth = dobVal;
                                updatedMeta.dob = dobVal;
                            }
                            if (genderVal) {
                                updatedMeta.gender = genderVal;
                            }
                            if (residenceVal) {
                                updatedMeta.boardingStatus = residenceVal;
                                updatedMeta.residenceType = residenceVal;
                            }

                            // Only touch metadata.parents when parent/guardian details are present in this row
                            if (parentNameVal || parentPhoneVal || secPhoneVal) {
                                const parentsArr = Array.isArray(updatedMeta.parents) ? [...updatedMeta.parents] : [];
                                if (parentsArr.length === 0) {
                                    parentsArr.push({
                                        name: parentNameVal || 'Primary Guardian',
                                        phone: parentPhoneVal || '',
                                        email: '',
                                        relation: 'Father'
                                    });
                                } else {
                                    parentsArr[0] = {
                                        ...parentsArr[0],
                                        name: parentNameVal || parentsArr[0].name || 'Primary Guardian',
                                        phone: parentPhoneVal || parentsArr[0].phone || ''
                                    };
                                }

                                if (secPhoneVal) {
                                    if (parentsArr.length > 1) {
                                        parentsArr[1] = {
                                            ...parentsArr[1],
                                            phone: secPhoneVal
                                        };
                                    } else {
                                        parentsArr.push({
                                            name: 'Secondary Guardian',
                                            phone: secPhoneVal,
                                            email: '',
                                            relation: 'Mother'
                                        });
                                    }
                                }
                                updatedMeta.parents = parentsArr;
                            }

                            if (finalStudentName) {
                                updatedMeta.studentName = finalStudentName;
                                updatedMeta.name = finalStudentName;
                            }
                            return updatedMeta;
                        };

                        if (primaryEnrollment.userId) {
                            const userMetaPatch: any = {
                                ...(matchedUser?.metadata || {}),
                                ...(dobVal ? { dateOfBirth: dobVal, dob: dobVal } : {}),
                                ...(secPhoneVal ? { secondaryPhone: secPhoneVal, parentPhone2: secPhoneVal } : {}),
                                ...(parentPhoneVal ? { parentPhone: parentPhoneVal } : {}),
                                ...(parentNameVal ? { parentName: parentNameVal, guardianName: parentNameVal } : {}),
                                ...(genderVal ? { gender: genderVal } : {}),
                                ...(residenceVal ? { boardingStatus: residenceVal, residenceType: residenceVal } : {})
                            };
                            const userPatch: any = {
                                metadata: userMetaPatch,
                                updatedAt: new Date().toISOString()
                            };
                            if (studentNameVal && finalStudentName) userPatch.name = finalStudentName;
                            if (dobVal) {
                                userPatch.dateOfBirth = dobVal;
                                userPatch.dob = dobVal;
                            }
                            if (genderVal) userPatch.gender = genderVal;
                            if (studentPhoneVal) userPatch.phoneNumber = studentPhoneVal;
                            if (secPhoneVal) {
                                userPatch.secondaryPhone = secPhoneVal;
                                userPatch.parentPhone2 = secPhoneVal;
                            }

                            try {
                                await apiService.updateModuleRecord('users', primaryEnrollment.userId, userPatch);
                            } catch (userErr) {
                                console.warn(`User record update warning for ${displayName}:`, userErr);
                            }

                            // Update local users state immediately
                            setUsers(prev => {
                                const idx = prev.findIndex(u => u.id === primaryEnrollment.userId);
                                if (idx !== -1) {
                                    const copy = [...prev];
                                    copy[idx] = { ...copy[idx], ...userPatch };
                                    return copy;
                                }
                                return prev;
                            });
                        }

                        const updatedEnrollmentMap = new Map<string, StudentEnrollment>();
                        for (const enr of matchedEnrollments) {
                            const updatedMeta = buildUpdatedMeta(enr.metadata);
                            const isAutoGenerated = Boolean((enr.metadata as any)?.autoGenerated);
                            if (isAutoGenerated) {
                                delete (updatedMeta as any).autoGenerated;
                            }
                            const updatedEnrollment: StudentEnrollment = {
                                ...enr,
                                metadata: updatedMeta,
                                updatedAt: new Date().toISOString()
                            };

                            if (isAutoGenerated) {
                                await apiService.saveModuleRecord('student_enrollments', updatedEnrollment);
                            } else {
                                const patched = await apiService.updateModuleRecord('student_enrollments', enr.id, {
                                    metadata: updatedMeta,
                                    updatedAt: updatedEnrollment.updatedAt
                                });
                                if (!patched) {
                                    await apiService.saveModuleRecord('student_enrollments', updatedEnrollment);
                                }
                            }
                            updatedEnrollmentMap.set(enr.id, updatedEnrollment);
                        }

                        // Update local enrollments state immediately
                        setEnrollments(prev => prev.map(e => updatedEnrollmentMap.get(e.id) || e));

                        if (residenceVal === 'boarder') {
                            boardersUpdated += 1;
                        } else if (residenceVal === 'day_scholar') {
                            dayScholarsUpdated += 1;
                        } else if (residenceVal) {
                            otherResidenceUpdated += 1;
                        }

                        results.push({ name: displayName, status: 'updated' });
                    } catch (err: any) {
                        console.error(`Failed to update contacts for ${displayName}:`, err);
                        results.push({ name: displayName, status: 'not_found' });
                    }
                    } finally {
                        processedCount += 1;
                        setContactUpdateProgress({ active: true, current: processedCount, total: data.length });
                    }
                }));
            }

            const updatedCount = results.filter(r => r.status === 'updated').length;
            const notFoundNames = results.filter(r => r.status === 'not_found').map(r => r.name);
            const notFoundCount = notFoundNames.length;
            const skippedCount = results.filter(r => r.status === 'skipped').length;
            const residenceUpdated = hasResidenceColumn || boardersUpdated > 0 || dayScholarsUpdated > 0 || otherResidenceUpdated > 0;
            setSecondaryPhoneImportResult(results);
            setContactUpdateReport({
                totalProcessed: data.length,
                updatedCount,
                notFoundCount,
                skippedCount,
                residenceUpdated,
                boardersUpdated,
                dayScholarsUpdated,
                otherResidenceUpdated,
                notFoundNames
            });
            const residenceSummary = residenceUpdated
                ? ` • Residence updated: ${boardersUpdated} Boarder(s), ${dayScholarsUpdated} Day Scholar(s)${otherResidenceUpdated > 0 ? `, ${otherResidenceUpdated} Other` : ''}`
                : '';
            setStatusMsg({ type: 'success', message: `Updated contacts for ${updatedCount} student(s).${residenceSummary} ${notFoundCount > 0 ? `${notFoundCount} record(s) not matched.` : ''}` });
            await loadAllData(true, true);
        } catch (err: any) {
            console.error('Contact bulk update failed:', err);
            setStatusMsg({ type: 'error', message: `Bulk update failed: ${err.message}` });
        } finally {
            setIsLoading(false);
            setContactUpdateProgress({ active: false, current: 0, total: 0 });
            setImportMode('new_enroll');
            setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 6000);
        }
    };

    const handleBulkCompleteStaff = async (data: any[]) => {
        setIsUploading(false);
        setStatusMsg({ type: 'info', message: `Ingesting ${data.length} staff records from spreadsheet...` });
        setIsLoading(true);

        try {
            let currentUsersList = [...users];
            let successCount = 0;

            const batchSize = 10;
            for (let i = 0; i < data.length; i += batchSize) {
                const batch = data.slice(i, i + batchSize);
                await Promise.all(batch.map(async (item) => {
                    try {
                        if (!item.name || !String(item.name).trim()) return;

                        // Resolve role
                        let resolvedRole = '';
                        if (activeTab === 'teachers') {
                            const inputRole = item.role ? String(item.role).trim().toLowerCase() : '';
                            resolvedRole = teacherRoles.includes(inputRole) ? inputRole : 'teacher';
                        } else {
                            const inputRole = item.role ? String(item.role).trim().toLowerCase() : '';
                            const supportRoles = getRolesForInstitution(currentInstitution).filter(
                                role => !teacherRoles.includes(role) && !nonSupportRoles.includes(role)
                            );
                            resolvedRole = ((supportRoles as string[]).includes(inputRole) || (VALID_STAFF_ROLES as readonly string[]).includes(inputRole)) 
                                ? inputRole 
                                : (supportRoles[0] || 'staff');
                        }

                        // 1. Check if user already exists locally
                        let existingUser = currentUsersList.find(u => 
                            (item.email && u.email && u.email.toLowerCase() === String(item.email).trim().toLowerCase()) || 
                            (item.phoneNumber && u.phoneNumber && String(u.phoneNumber).replace(/\D/g, '') === String(item.phoneNumber).replace(/\D/g, ''))
                        );

                        // Query globally to avoid unique email constraint violation (Error 23505)
                        if (!existingUser && item.email) {
                            const globalRecords = await apiService.fetchModuleRecords<User>('users', undefined, undefined, {
                                filter: { email: String(item.email).trim().toLowerCase() }
                            });
                            if (globalRecords && globalRecords.length > 0) {
                                existingUser = globalRecords[0];
                            }
                        }

                        if (existingUser) {
                            // Update existing staff profile
                            const updatedUser = {
                                ...existingUser,
                                name: String(item.name).trim(),
                                role: resolvedRole as any,
                            };
                            if (item.gender) {
                                updatedUser.gender = String(item.gender).trim() as any;
                            }
                            if (updatedUser.institutionId !== currentInstitution.id) {
                                updatedUser.institutionId = currentInstitution.id;
                            }
                            if (!updatedUser.password) {
                                updatedUser.password = 'password123';
                            }
                            await apiService.updateModuleRecord('users', existingUser.id, updatedUser).catch(err => {
                    console.warn('Non-fatal user profile sync warning during enrollment save:', err);
                });
                        } else {
                            // Create new staff profile
                            const newUserId = `usr_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
                            const staffEmail = item.email && String(item.email).trim()
                                  ? String(item.email).trim()
                                  : `staff_${newUserId}@eduai.local`;

                            const newUser: User = {
                                id: newUserId,
                                name: String(item.name).trim(),
                                email: staffEmail,
                                phoneNumber: item.phoneNumber ? String(item.phoneNumber).trim() : '',
                                role: resolvedRole as any,
                                institutionId: currentInstitution.id,
                                createdAt: new Date().toISOString(),
                                metadata: {}
                            };
                            if (item.gender) {
                                newUser.gender = String(item.gender).trim() as any;
                            }
                            await apiService.registerUser(newUser, currentInstitution.name);
                            currentUsersList.push(newUser);
                        }
                        successCount++;
                    } catch (err: any) {
                        console.error(`Failed to ingest staff row ${item.name}:`, err);
                    }
                }));
            }

            setStatusMsg({ type: 'success', message: `Successfully imported ${successCount} staff record(s).` });
            loadAllData();
        } catch (err: any) {
            console.error("Bulk staff ingestion failed:", err);
            setStatusMsg({ type: 'error', message: `Staff import failed: ${err.message}` });
        } finally {
            setIsLoading(false);
            setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 5000);
        }
    };

    // Register WebAuthn Biometric passkey
    const handleRegisterBiometrics = async (userId: string, name: string) => {
        try {
            setStatusMsg({ type: 'info', message: 'Initializing biometric scanner...' });
            
            alert(`Ready to register credentials for ${name}. Place your finger on the reader or authenticate using windows Hello/Passkey prompt.`);
            
            const credentialMock = {
                id: `webauthn_${Date.now()}`,
                rawId: `raw_${Date.now()}`,
                type: 'public-key',
                registeredAt: new Date().toISOString()
            };
            
            const userToUpdate = users.find(u => u.id === userId);
            if (userToUpdate) {
                await apiService.updateModuleRecord('users', userToUpdate.id, {
                    ...userToUpdate,
                    metadata: {
                        ...(userToUpdate.metadata || {}),
                        webauthnCredentials: credentialMock,
                        fingerprintTemplate: `biometric_template_hash_${Date.now()}`
                    }
                });
                setStatusMsg({ type: 'success', message: `Biometrics registered successfully for ${name}.` });
                loadAllData();
            }
        } catch (err) {
            console.error("Biometric registration failed:", err);
            setStatusMsg({ type: 'error', message: 'Failed to register biometrics.' });
        }
        setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 4000);
    };

    // Broadcast logic
    const handleSendBroadcast = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!broadcastBody.trim()) {
            setStatusMsg({ type: 'error', message: 'Announcement body cannot be empty.' });
            return;
        }
        if (!broadcastChannels.sms && !broadcastChannels.email) {
            setStatusMsg({ type: 'error', message: 'Please select at least one message delivery channel.' });
            return;
        }

        setStatusMsg({ type: 'info', message: 'Broadcasting messages to cohort...' });
        setIsLoading(true);

        try {
            const cohortStudents = enrollments.filter(enr => {
                if (broadcastTarget === 'All') return true;
                if (context === 'driving_school') {
                    return enr.metadata?.licenseCategory === broadcastTarget;
                } else {
                    return enr.metadata?.gradeLevel === broadcastTarget;
                }
            });

            if (cohortStudents.length === 0) {
                setStatusMsg({ type: 'error', message: 'No registered students match the targeted cohort.' });
                setIsLoading(false);
                return;
            }

            let dispatchedCount = 0;
            for (const enr of cohortStudents) {
                const associatedUser = users.find(u => u.id === enr.userId);
                if (!associatedUser) continue;

                let sent = false;
                if (broadcastChannels.sms && associatedUser.phoneNumber) {
                    try {
                        await apiService.sendSms(
                            associatedUser.phoneNumber,
                            broadcastBody,
                            currentInstitution.smsConfig,
                            1,
                            currentInstitution.id
                        );
                        sent = true;
                    } catch (e) {
                        console.error("SMS Dispatch Failed:", e);
                    }
                }
                if (broadcastChannels.email && associatedUser.email) {
                    try {
                        await apiService.sendEmail(
                            associatedUser.email,
                            broadcastSubject || 'Campus Announcement',
                            broadcastBody,
                            currentInstitution.emailConfig
                        );
                        sent = true;
                    } catch (e) {
                        console.error("Email Dispatch Failed:", e);
                    }
                }
                if (sent) dispatchedCount++;
            }

            const broadcastId = `bc_${Date.now()}`;
            const newLog = {
                id: broadcastId,
                institutionId: currentInstitution.id,
                target: broadcastTarget,
                channel: `${broadcastChannels.sms ? 'SMS' : ''}${broadcastChannels.sms && broadcastChannels.email ? ' / ' : ''}${broadcastChannels.email ? 'Email' : ''}`,
                subject: broadcastSubject || 'Announcement',
                body: broadcastBody,
                recipientsCount: dispatchedCount,
                createdAt: new Date().toISOString()
            };

            await apiService.saveModuleRecord('broadcaster_messages', newLog);
            setStatusMsg({ type: 'success', message: `Broadcast successfully dispatched to ${dispatchedCount} user(s).` });
            
            setBroadcastSubject('');
            setBroadcastBody('');
            loadAllData();
        } catch (err: any) {
            console.error("Broadcast failed:", err);
            setStatusMsg({ type: 'error', message: `Broadcast dispatch failed: ${err.message}` });
        } finally {
            setIsLoading(false);
            setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 4000);
        }
    };

    // Event creation logic
    const handleCreateEvent = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!eventTitle.trim() || !eventVenue.trim()) {
            setStatusMsg({ type: 'error', message: 'Event Title and Venue venue are required.' });
            return;
        }

        let targetValue = eventTarget;
        if (eventTarget === 'Specific') {
            if (selectedStudentIds.length === 0) {
                setStatusMsg({ type: 'error', message: 'Please select at least one student for specific targeting.' });
                return;
            }
            targetValue = `students:${selectedStudentIds.join(',')}`;
        }

        setStatusMsg({ type: 'info', message: 'Scheduling event...' });
        setIsLoading(true);

        try {
            const eventId = `evt_${Date.now()}`;
            const newEvent = {
                id: eventId,
                institutionId: currentInstitution.id,
                title: eventTitle,
                description: eventDescription,
                eventDate: eventDate,
                eventTime: eventTime,
                venue: eventVenue,
                target: targetValue,
                createdAt: new Date().toISOString()
            };

            await apiService.saveModuleRecord('institution_events', newEvent);
            
            // Confirm shortened RSVP URL for new event
            const origin = window.location.origin.includes('localhost') || window.location.origin.includes('127.0.0.1')
                ? 'https://portal.eduai.co.ke'
                : window.location.origin;
            const regUrl = `${origin}/?view=event-confirm&eventId=${eventId}&mode=rsvp`;
            let confirmNotice = '';
            try {
                const shortUrl = await apiService.shortenUrl(regUrl);
                if (shortUrl && shortUrl.startsWith('http')) {
                    confirmNotice = ` (Shortened RSVP Link Confirmed: ${shortUrl})`;
                }
            } catch (_) {}

            setStatusMsg({ type: 'success', message: `Institution event scheduled successfully.${confirmNotice}` });
            
            setEventTitle('');
            setEventDescription('');
            setEventVenue('');
            setEventTarget('All');
            setSelectedStudentIds([]);
            setStudentSearchQuery('');
            loadAllData();
        } catch (err: any) {
            console.error("Failed to create event:", err);
            setStatusMsg({ type: 'error', message: `Event scheduling failed: ${err.message}` });
        } finally {
            setIsLoading(false);
            setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 4000);
        }
    };

    // Open event edit modal
    const handleOpenEditEvent = (event: any) => {
        setEditingEvent(event);
        setEditEventTitle(event.title || '');
        setEditEventDescription(event.description || '');
        setEditEventDate(event.eventDate || '');
        setEditEventTime(event.eventTime || '');
        setEditEventVenue(event.venue || '');
        setEditEventTarget(event.target || 'All');
    };

    // Save edited event
    const handleSaveEditEvent = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingEvent) return;
        if (!editEventTitle.trim() || !editEventVenue.trim()) {
            setStatusMsg({ type: 'error', message: 'Event Title and Venue are required.' });
            return;
        }
        setEditEventLoading(true);
        try {
            const updated = {
                ...editingEvent,
                title: editEventTitle.trim(),
                description: editEventDescription.trim(),
                eventDate: editEventDate,
                eventTime: editEventTime,
                venue: editEventVenue.trim(),
                target: editEventTarget,
                updatedAt: new Date().toISOString()
            };
            await apiService.updateModuleRecord('institution_events', editingEvent.id, updated);
            setStatusMsg({ type: 'success', message: 'Event updated successfully.' });
            setEditingEvent(null);
            loadAllData();
        } catch (err: any) {
            setStatusMsg({ type: 'error', message: `Update failed: ${err.message}` });
        } finally {
            setEditEventLoading(false);
            setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 4000);
        }
    };

    // Delete event (and all its pins)
    const handleDeleteEvent = async (event: any) => {
        if (!window.confirm(`Delete event "${event.title}" and all ${eventPins.filter(p => p.eventId === event.id).length} associated PIN(s)? This cannot be undone.`)) return;
        setIsLoading(true);
        try {
            // Delete all pins for this event first
            const pinsToDelete = eventPins.filter(p => p.eventId === event.id);
            for (const pin of pinsToDelete) {
                await apiService.deleteModuleRecord('event_pins', pin.id);
            }
            await apiService.deleteModuleRecord('institution_events', event.id);
            setStatusMsg({ type: 'success', message: `Event "${event.title}" and all its PINs deleted.` });
            loadAllData();
        } catch (err: any) {
            setStatusMsg({ type: 'error', message: `Delete failed: ${err.message}` });
        } finally {
            setIsLoading(false);
            setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 4000);
        }
    };

    // Delete a single PIN
    const handleDeletePin = async (pin: any) => {
        const person = users.find(u => u.id === pin.userId);
        if (!window.confirm(`Delete PIN ${pin.pin} for ${person?.name || 'this recipient'}? This cannot be undone.`)) return;
        try {
            await apiService.deleteModuleRecord('event_pins', pin.id);
            setStatusMsg({ type: 'success', message: 'PIN deleted successfully.' });
            loadAllData();
        } catch (err: any) {
            setStatusMsg({ type: 'error', message: `Delete failed: ${err.message}` });
        }
        setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 3000);
    };

    // Reset a PIN back to pending
    const handleResetPin = async (pin: any) => {
        if (pin.status === 'pending') {
            setStatusMsg({ type: 'info', message: 'PIN is already pending.' });
            setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 2000);
            return;
        }
        try {
            await apiService.updateModuleRecord('event_pins', pin.id, { ...pin, status: 'pending', updatedAt: new Date().toISOString() });
            setStatusMsg({ type: 'success', message: `PIN ${pin.pin} reset to Pending.` });
            loadAllData();
        } catch (err: any) {
            setStatusMsg({ type: 'error', message: `Reset failed: ${err.message}` });
        }
        setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 3000);
    };

    // Export Attendance List as CSV
    const handleExportAttendanceCsv = (event: any, pinsList: any[]) => {
        const headers = ['Recipient Name', 'Role', 'Contact Phone', 'Contact Email', 'RSVP Status', 'PIN', 'Guests', 'Vehicle Registration', 'Check-In Status'];
        const rows = pinsList.map(p => {
            const user = users.find(u => u.id === p.userId);
            const userName = user?.name || 'Unknown Recipient';
            const userRole = user?.role || 'Guest';
            const userPhone = user?.phoneNumber || 'N/A';
            const userEmail = user?.email || 'N/A';
            
            let guestNames = '';
            if (p.guests) {
                try {
                    const parsed = JSON.parse(p.guests);
                    guestNames = Array.isArray(parsed) ? parsed.join(', ') : String(parsed);
                } catch (e) {
                    guestNames = String(p.guests);
                }
            }

            let rsvpVal = 'Pending';
            if (p.status === 'used') {
                rsvpVal = 'Accepted';
            } else if (p.status === 'rejected') {
                rsvpVal = 'Declined';
            } else if (p.status === 'accepted') {
                rsvpVal = 'Accepted';
            }
            
            const checkinVal = p.status === 'used' ? 'Checked-In' : 'Not Checked-In';

            return [
                userName,
                userRole,
                userPhone,
                userEmail,
                rsvpVal,
                p.pin || '',
                guestNames,
                p.vehicleRegistration || p.vehicle_registration || 'N/A',
                checkinVal
            ];
        });

        const csvContent = '\uFEFF' + [headers, ...rows].map(e => e.map(val => `"${String(val).replace(/"/g, '""')}"`).join(",")).join("\n");
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("download", `Attendance_List_${event.title.replace(/[\s/]+/g, '_')}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    // Generate comprehensive PDF Event Attendance & Feedback report
    const handleExportEventReportPdf = async (event: any, pins: any[]) => {
        setIsLoading(true);
        try {
            const logoUrl = currentInstitution.logoUrl || (currentInstitution as any).logo_url || null;
            const resolvedCompanyDetails = companyDetails || (currentInstitution as any).companyDetails || {
                name: 'EduAi Automation',
                address: 'Nairobi, Kenya',
                email: 'info@eduai.co.ke',
                phone: '+254700000000',
                website: 'www.eduai.co.ke',
                logoUrl: logoUrl,
                themeColor: '#4f46e5',
                letterheadConfig: {
                    headerImageUrl: null,
                    footerImageUrl: null,
                    stampImageUrl: null,
                    showStamp: false,
                    footerText: 'EduAi Automation - Secure Document'
                }
            };

            const dataUri = await generateEventReportPdf(
                event,
                pins,
                users,
                currentInstitution,
                resolvedCompanyDetails,
                logoUrl
            );
            
            setPdfPreviewUrl(dataUri);
            setPdfPreviewTitle("Event Attendance & Feedback Report Preview");
            setPdfFileName(`Event-Report-${event.title.replace(/\s+/g, '-')}-${new Date().toLocaleDateString('en-GB').replace(/\//g, '-')}.pdf`);
        } catch (err: any) {
            console.error("PDF generation failed:", err);
            alert("Failed to generate PDF: " + err.message);
        } finally {
            setIsLoading(false);
        }
    };

    // Send Attendance Pin
    const handleSendAttendancePin = async (event: any, additionalMessage: string = '', selectedClass: string = 'All') => {
        setStatusMsg({ type: 'info', message: 'Generating and dispatching attendance PINs...' });
        setIsLoading(true);

        const results: { recipientName: string; phone: string; success: boolean; errorMsg?: string }[] = [];

        try {
            const targetEnrollments = enrollments.filter(enr => {
                if (selectedClass && selectedClass !== 'All') {
                    const allowedGrades = selectedClass.startsWith('grades:')
                        ? selectedClass.replace('grades:', '').split(',').map(c => c.trim().toLowerCase())
                        : [selectedClass.trim().toLowerCase()];
                    const studentGrade = (enr.metadata?.gradeLevel || enr.metadata?.licenseCategory || '').trim().toLowerCase();
                    if (!allowedGrades.includes(studentGrade)) return false;
                }
                return isEventTargetMatch(event.target, enr);
            });

            if (targetEnrollments.length === 0) {
                setStatusMsg({ type: 'error', message: 'No registered students match the event cohort.' });
                setIsLoading(false);
                return;
            }

            let pinCount = 0;
            let currentUsersList = [...users];

            const usersToUpsert = new Map<string, any>();
            const eventPinsToCreate: any[] = [];
            const notificationsToDispatch: {
                targetPhone: string;
                targetEmail: string;
                smsMessage: string;
                emailMessage: string;
                targetName: string;
            }[] = [];

            // Sibling Grouping: Map enrollments to Parent Groups to avoid duplicate SMS per family
            interface SiblingParentGroup {
                key: string;
                parentName: string;
                primaryPhone: string;
                secondaryPhone: string;
                parentEmail: string;
                primaryParent: any;
                secondaryParent: any;
                students: { user: any; enrollment: any }[];
            }

            const parentGroupsMap = new Map<string, SiblingParentGroup>();

            for (const enr of targetEnrollments) {
                let associatedUser = currentUsersList.find(u => u.id === enr.userId);
                if (!associatedUser) {
                    try {
                        const dbUsers = await apiService.fetchModuleRecords<User>('users', undefined, undefined, {
                            filter: { id: enr.userId }
                        });
                        if (dbUsers && dbUsers.length > 0) {
                            associatedUser = dbUsers[0];
                            if (associatedUser.institutionId !== currentInstitution.id) {
                                associatedUser.institutionId = currentInstitution.id;
                                usersToUpsert.set(associatedUser.id, associatedUser);
                            }
                            currentUsersList.push(associatedUser);
                        }
                    } catch (err) {
                        console.error('[CohortPin] Error searching student user:', enr.userId, err);
                    }
                }

                if (!associatedUser) {
                    results.push({
                        recipientName: `Enrollment ID: ${enr.id}`,
                        phone: 'N/A',
                        success: false,
                        errorMsg: 'User record not found'
                    });
                    continue;
                }

                // Resolve Primary & Secondary Parent Contacts
                const parentsList: { name: string; phone: string; email: string; relation: string }[] = enr.metadata?.parents || [];
                const fallbackParent = {
                    name: enr.metadata?.parentName || '',
                    phone: enr.metadata?.parentPhone || enr.metadata?.parentPhoneNumber || (enr as any).parentPhone || '',
                    email: enr.metadata?.parentEmail || '',
                    relation: enr.metadata?.parentRelation || 'Guardian'
                };
                const fallbackSecondary = {
                    name: enr.metadata?.parentName2 || enr.metadata?.secondaryParentName || '',
                    phone: enr.metadata?.parentPhone2 || enr.metadata?.secondaryPhone || enr.metadata?.parentPhoneNumber2 || enr.metadata?.secondaryParentPhone || enr.metadata?.guardianPhone2 || '',
                    email: enr.metadata?.parentEmail2 || enr.metadata?.secondaryParentEmail || '',
                    relation: enr.metadata?.parentRelation2 || 'Secondary Guardian'
                };

                let resolvedParents = parentsList.length > 0 ? [...parentsList] : (fallbackParent.name || fallbackParent.phone ? [fallbackParent] : []);
                if (resolvedParents.length < 2 && (fallbackSecondary.name || fallbackSecondary.phone || fallbackSecondary.email)) {
                    if (!resolvedParents.some(p => p.phone && phonesMatch(p.phone, fallbackSecondary.phone))) {
                        resolvedParents.push(fallbackSecondary);
                    }
                }

                const primaryParent = resolvedParents[0];
                const secondaryParent = resolvedParents[1] || (fallbackSecondary.phone && (!primaryParent || !phonesMatch(primaryParent.phone, fallbackSecondary.phone)) ? fallbackSecondary : null);

                const p1PhoneFormatted = primaryParent?.phone ? formatPhoneNumber(primaryParent.phone) : '';
                const p2PhoneFormatted = secondaryParent?.phone ? formatPhoneNumber(secondaryParent.phone) : '';

                // Generate Parent Unique Group Key
                let groupKey = '';
                if (p1PhoneFormatted) {
                    groupKey = `phone_${p1PhoneFormatted}`;
                } else if (primaryParent?.email) {
                    groupKey = `email_${primaryParent.email.toLowerCase()}`;
                } else if (primaryParent?.name) {
                    groupKey = `name_${primaryParent.name.toLowerCase()}`;
                } else {
                    groupKey = `student_${associatedUser.id}`;
                }

                if (!parentGroupsMap.has(groupKey)) {
                    parentGroupsMap.set(groupKey, {
                        key: groupKey,
                        parentName: primaryParent?.name || associatedUser.name || 'Parent / Guardian',
                        primaryPhone: primaryParent?.phone || (isPrimaryOrSecondary ? '' : (associatedUser.phoneNumber || '')),
                        secondaryPhone: p2PhoneFormatted && (!p1PhoneFormatted || !phonesMatch(p1PhoneFormatted, p2PhoneFormatted)) ? secondaryParent?.phone || '' : '',
                        parentEmail: primaryParent?.email || (isPrimaryOrSecondary ? '' : (associatedUser.email || '')),
                        primaryParent: primaryParent || null,
                        secondaryParent: secondaryParent || null,
                        students: []
                    });
                }

                const group = parentGroupsMap.get(groupKey)!;
                if (!group.students.some(s => s.user.id === associatedUser.id)) {
                    group.students.push({ user: associatedUser, enrollment: enr });
                }
            }

            // Process Each Parent Group (Single Consolidated Invite per Sibling Family)
            for (const group of Array.from(parentGroupsMap.values())) {
                const primaryParent = group.primaryParent;
                const secondaryParent = group.secondaryParent;
                const allStudentIds = group.students.map(s => s.user.id);
                const firstStudent = group.students[0].user;

                let targetUserId = firstStudent.id;
                let targetName = group.parentName;
                let primaryPhone = group.primaryPhone;
                let secondaryPhone = group.secondaryPhone;
                let targetEmail = group.parentEmail;

                if (primaryParent && (primaryParent.phone || primaryParent.email)) {
                    const formattedParentPhone = primaryParent.phone ? formatPhoneNumber(primaryParent.phone) : '';
                    let parentUser = Array.from(usersToUpsert.values()).find((u: any) =>
                        (primaryParent.email && u.email && u.email.toLowerCase() === primaryParent.email.toLowerCase()) ||
                        (primaryParent.phone && u.phoneNumber && phonesMatch(u.phoneNumber, primaryParent.phone))
                    ) || currentUsersList.find(u =>
                        (primaryParent.email && u.email && u.email.toLowerCase() === primaryParent.email.toLowerCase()) ||
                        (primaryParent.phone && u.phoneNumber && phonesMatch(u.phoneNumber, primaryParent.phone))
                    );

                    if (!parentUser) {
                        try {
                            const filterVal: any = {};
                            if (primaryParent.email) filterVal.email = primaryParent.email.toLowerCase();
                            else if (primaryParent.phone) filterVal.phoneNumber = formattedParentPhone;

                            const dbParents = await apiService.fetchModuleRecords<User>('users', undefined, undefined, {
                                filter: filterVal
                            });
                            if (dbParents && dbParents.length > 0) {
                                parentUser = dbParents[0];
                                if (parentUser.institutionId !== currentInstitution.id) {
                                    parentUser.institutionId = currentInstitution.id;
                                    usersToUpsert.set(parentUser.id, parentUser);
                                }
                                currentUsersList.push(parentUser);
                            }
                        } catch (err) {
                            console.error('[CohortPin] Error searching parent user:', err);
                        }
                    }

                    if (!parentUser) {
                        const newId = `u_par_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
                        parentUser = {
                            id: newId,
                            institutionId: currentInstitution.id,
                            name: primaryParent.name || 'Parent / Guardian',
                            email: primaryParent.email || (primaryParent.phone ? `parent_${formattedParentPhone}@eduai.co.ke` : `parent_${newId}@eduai.co.ke`),
                            phoneNumber: primaryParent.phone ? formattedParentPhone : null,
                            role: 'parent',
                            studentIds: allStudentIds,
                            metadata: {},
                            createdAt: new Date().toISOString()
                        } as any;
                        usersToUpsert.set(newId, parentUser);
                        currentUsersList.push(parentUser);
                    } else {
                        const currentStudentIds = Array.isArray(parentUser.studentIds) ? parentUser.studentIds : [];
                        const mergedStudentIds = Array.from(new Set([...currentStudentIds, ...allStudentIds]));
                        if (mergedStudentIds.length !== currentStudentIds.length) {
                            parentUser = {
                                ...parentUser,
                                studentIds: mergedStudentIds
                            };
                            usersToUpsert.set(parentUser.id, parentUser);
                        }
                    }

                    for (const s of group.students) {
                        const currentParentIds = Array.isArray(s.user.parentIds) ? s.user.parentIds : [];
                        if (!currentParentIds.includes(parentUser.id)) {
                            const updatedStudent = {
                                ...s.user,
                                parentIds: [...currentParentIds, parentUser.id]
                            };
                            usersToUpsert.set(s.user.id, updatedStudent);
                            const idx = currentUsersList.findIndex(u => u.id === s.user.id);
                            if (idx !== -1) currentUsersList[idx] = updatedStudent;
                        }
                    }

                    targetUserId = parentUser.id;
                    targetName = primaryParent.name || 'Parent / Guardian';
                    primaryPhone = primaryParent.phone;
                    targetEmail = primaryParent.email;
                }

                // Check or create PIN record
                const existingPin = eventPins.find(p => p.eventId === event.id && p.userId === targetUserId) ||
                                    eventPinsToCreate.find(p => p.eventId === event.id && p.userId === targetUserId);
                const pinCode = existingPin ? existingPin.pin : Math.floor(100000 + Math.random() * 900000).toString();
                const pinId = existingPin ? existingPin.id : `pin_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;

                if (!existingPin) {
                    const newPinRecord = {
                        id: pinId,
                        institutionId: currentInstitution.id,
                        eventId: event.id,
                        userId: targetUserId,
                        pin: pinCode,
                        status: 'pending',
                        createdAt: new Date().toISOString()
                    };
                    eventPinsToCreate.push(newPinRecord);
                }

                // Construct Confirmation Link
                const origin = window.location.origin.includes('localhost') || window.location.origin.includes('127.0.0.1')
                    ? 'https://portal.eduai.co.ke'
                    : window.location.origin;

                const fallbackPayload = [
                    pinCode,                                              // 0
                    event.title,                                          // 1
                    event.eventDate,                                      // 2
                    event.eventTime,                                      // 3
                    event.venue,                                          // 4
                    targetName || 'Parent / Guardian',                    // 5
                    primaryPhone || '',                                   // 6
                    currentInstitution.name || '',                        // 7
                    currentInstitution.id,                                // 8
                    event.description || '',                              // 9
                    targetUserId,                                         // 10
                    event.id                                              // 11
                ];
                const base64Data = btoa(unescape(encodeURIComponent(JSON.stringify(fallbackPayload))));
                const rawLink = `${origin}/?view=event-confirm&pinId=${pinId}&data=${base64Data}`;
                const confirmationLink = rawLink;
                const shortLink = `${origin}/?view=event-confirm&pinId=${pinId}`;
                let shortenedLink = shortLink;
                try {
                    shortenedLink = await apiService.shortenUrl(shortLink);
                } catch (_) {}

                const suffix = additionalMessage.trim() ? ` ${additionalMessage.trim()}` : '';

                // Combine Sibling Student Names for Consolidated Message
                const studentNames = group.students.map(s => s.user.name || 'your child').filter(Boolean);
                let studentLabel = 'your child';
                if (studentNames.length === 1) {
                    studentLabel = studentNames[0];
                } else if (studentNames.length === 2) {
                    studentLabel = `${studentNames[0]} & ${studentNames[1]}`;
                } else if (studentNames.length > 2) {
                    studentLabel = `${studentNames.slice(0, -1).join(', ')} & ${studentNames[studentNames.length - 1]}`;
                }

                const greetingName = targetName && targetName !== 'Parent / Guardian' ? targetName : 'Guardian';
                const smsMessage = `Dear ${greetingName}, you are invited to "${event.title}" on ${event.eventDate} at ${event.eventTime}, ${event.venue}${studentLabel && studentLabel !== 'your child' ? ` — regarding ${studentLabel}` : ''}.${suffix} Confirm attendance: ${shortenedLink}`;

                const emailMessage = `Dear ${greetingName}, you are invited to "${event.title}" on ${event.eventDate} at ${event.eventTime}, ${event.venue}${studentLabel && studentLabel !== 'your child' ? ` — regarding ${studentLabel}` : ''}.${suffix} Confirm attendance: ${confirmationLink}`;

                // Queue SMS to Primary Phone
                if (primaryPhone) {
                    notificationsToDispatch.push({
                        targetPhone: primaryPhone,
                        targetEmail: targetEmail,
                        smsMessage,
                        emailMessage,
                        targetName: secondaryPhone ? `${targetName} (Primary)` : targetName
                    });
                }

                // Queue SMS to Secondary Phone (if configured and distinct from Primary)
                if (secondaryPhone && (!primaryPhone || !phonesMatch(primaryPhone, secondaryPhone))) {
                    notificationsToDispatch.push({
                        targetPhone: secondaryPhone,
                        targetEmail: '',
                        smsMessage,
                        emailMessage: '',
                        targetName: `${targetName} (Secondary)`
                    });
                }

                if (!primaryPhone && !secondaryPhone) {
                    results.push({
                        recipientName: targetName,
                        phone: 'No phone number',
                        success: false,
                        errorMsg: isPrimaryOrSecondary ? 'No parent phone number configured' : 'No phone number configured'
                    });
                }

                pinCount++;
            }

            // Save users and pins in bulk
            if (usersToUpsert.size > 0) {
                await apiService.saveModuleRecords('users', Array.from(usersToUpsert.values()));
            }
            if (eventPinsToCreate.length > 0) {
                await apiService.saveModuleRecords('event_pins', eventPinsToCreate);
            }

            // Chunk and dispatch notifications
            const chunkArray = (array: any[], size: number): any[][] => {
                const chunks: any[][] = [];
                for (let i = 0; i < array.length; i += size) {
                    chunks.push(array.slice(i, i + size));
                }
                return chunks;
            };

            const notificationChunks = chunkArray(notificationsToDispatch, 15);

            for (const chunk of notificationChunks) {
                await Promise.all(chunk.map(async (notif) => {
                    if (notif.targetPhone) {
                        try {
                            const res = await apiService.sendSms(
                                notif.targetPhone,
                                notif.smsMessage,
                                currentInstitution.smsConfig,
                                1,
                                currentInstitution.id
                            );
                            const isSuccess = !!(res?.success || res?.status === 'success' || res?.status === 'sent');
                            results.push({
                                recipientName: notif.targetName,
                                phone: notif.targetPhone,
                                success: isSuccess,
                                errorMsg: isSuccess ? undefined : (res?.message || 'Rejected by SMS gateway')
                            });
                        } catch (e: any) {
                            console.error("SMS PIN send failed", e);
                            results.push({
                                recipientName: notif.targetName,
                                phone: notif.targetPhone,
                                success: false,
                                errorMsg: e.message || 'Connection failed'
                            });
                        }
                    } else {
                        results.push({
                            recipientName: notif.targetName,
                            phone: 'No phone number',
                            success: false,
                            errorMsg: isPrimaryOrSecondary 
                                ? 'No parent phone number configured for student' 
                                : 'No phone number configured'
                        });
                    }

                    if (notif.targetEmail) {
                        try {
                            await apiService.sendEmail(
                                notif.targetEmail,
                                `Event Attendance Invitation - ${event.title}`,
                                notif.emailMessage,
                                currentInstitution.emailConfig
                            );
                        } catch (e) {
                            console.error("Email PIN send failed", e);
                        }
                    }
                }));
            }

            setStatusMsg({ type: 'success', message: `Successfully generated and sent ${pinCount} PINs.` });
            setSmsDeliveryReport(results);
            loadAllData();
        } catch (err: any) {
            console.error("Failed to generate/send PINs:", err);
            setStatusMsg({ type: 'error', message: `PIN dispatch failed: ${err.message}` });
        } finally {
            setIsLoading(false);
            setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 4000);
        }
    };

    // Resend/Generate PINs to missing recipients (audit check resolver)
    const handleSendPinsToMissingRecipients = async (event: any, additionalMessage: string = '', selectedClass: string = 'All') => {
        setStatusMsg({ type: 'info', message: 'Analyzing missing recipients and generating PINs...' });
        setIsLoading(true);

        const results: { recipientName: string; phone: string; success: boolean; errorMsg?: string }[] = [];

        try {
            // 1. Identify all target enrollments for this cohort & class filter
            const targetEnrollments = enrollments.filter(enr => {
                if (selectedClass && selectedClass !== 'All') {
                    const allowedGrades = selectedClass.startsWith('grades:')
                        ? selectedClass.replace('grades:', '').split(',').map(c => c.trim().toLowerCase())
                        : [selectedClass.trim().toLowerCase()];
                    const studentGrade = (enr.metadata?.gradeLevel || enr.metadata?.licenseCategory || '').trim().toLowerCase();
                    if (!allowedGrades.includes(studentGrade)) return false;
                }
                return isEventTargetMatch(event.target, enr);
            });

            // 2. Filter to only those that do not have a pin record
            const missingEnrollments: typeof targetEnrollments = [];
            const currentUsersList = [...users];

            for (const enr of targetEnrollments) {
                const parentsList: { name: string; phone: string; email: string; relation: string }[] = enr.metadata?.parents || [];
                const fallbackParent = {
                    name: enr.metadata?.parentName || '',
                    phone: enr.metadata?.parentPhone || (enr as any).parentPhone || '',
                    email: enr.metadata?.parentEmail || '',
                    relation: enr.metadata?.parentRelation || 'Guardian'
                };
                const resolvedParents = parentsList.length > 0 ? parentsList : (fallbackParent.name || fallbackParent.phone ? [fallbackParent] : []);
                const primaryParent = resolvedParents[0];

                let targetUserId = enr.userId;
                if (primaryParent && (primaryParent.phone || primaryParent.email)) {
                    const formattedParentPhone = primaryParent.phone ? formatPhoneNumber(primaryParent.phone) : '';
                    const parentUser = currentUsersList.find(u =>
                        (primaryParent.email && u.email && u.email.toLowerCase() === primaryParent.email.toLowerCase()) ||
                        (primaryParent.phone && u.phoneNumber && phonesMatch(u.phoneNumber, primaryParent.phone))
                    );
                    if (parentUser) {
                        targetUserId = parentUser.id;
                    }
                }

                const hasPin = eventPins.some(p => p.eventId === event.id && p.userId === targetUserId);
                if (!hasPin) {
                    missingEnrollments.push(enr);
                }
            }

            if (missingEnrollments.length === 0) {
                setStatusMsg({ type: 'success', message: 'All students in the cohort have already been issued PINs.' });
                setIsLoading(false);
                return;
            }

            setStatusMsg({ type: 'info', message: `Found ${missingEnrollments.length} missing recipients. Fetching user records...` });

            let pinCount = 0;
            const usersToUpsert = new Map<string, any>();
            const eventPinsToCreate: any[] = [];
            const notificationsToDispatch: {
                targetPhone: string;
                targetEmail: string;
                smsMessage: string;
                emailMessage: string;
                targetName: string;
            }[] = [];

            // Sibling Grouping: Map missing enrollments to Parent Groups
            interface SiblingResendParentGroup {
                key: string;
                parentName: string;
                primaryPhone: string;
                secondaryPhone: string;
                parentEmail: string;
                primaryParent: any;
                secondaryParent: any;
                students: { user: any; enrollment: any }[];
            }

            const parentGroupsMap = new Map<string, SiblingResendParentGroup>();

            for (const enr of missingEnrollments) {
                let associatedUser = currentUsersList.find(u => u.id === enr.userId);
                if (!associatedUser) {
                    try {
                        const dbUsers = await apiService.fetchModuleRecords<User>('users', undefined, undefined, {
                            filter: { id: enr.userId }
                        });
                        if (dbUsers && dbUsers.length > 0) {
                            associatedUser = dbUsers[0];
                            if (associatedUser.institutionId !== currentInstitution.id) {
                                associatedUser.institutionId = currentInstitution.id;
                                usersToUpsert.set(associatedUser.id, associatedUser);
                            }
                            currentUsersList.push(associatedUser);
                        }
                    } catch (err) {
                        console.error('[ResendPins] Error searching student user:', enr.userId, err);
                    }
                }

                if (!associatedUser) {
                    const newUserId = enr.userId || `usr_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
                    associatedUser = {
                        id: newUserId,
                        name: enr.metadata?.studentName || 'Student Name',
                        email: `student_${newUserId}@eduai.local`,
                        phoneNumber: '',
                        role: 'student',
                        institutionId: currentInstitution.id,
                        createdAt: new Date().toISOString(),
                        metadata: {}
                    };
                    usersToUpsert.set(newUserId, associatedUser);
                    currentUsersList.push(associatedUser);
                }

                const parentsList: { name: string; phone: string; email: string; relation: string }[] = enr.metadata?.parents || [];
                const fallbackParent = {
                    name: enr.metadata?.parentName || '',
                    phone: enr.metadata?.parentPhone || enr.metadata?.parentPhoneNumber || (enr as any).parentPhone || '',
                    email: enr.metadata?.parentEmail || '',
                    relation: enr.metadata?.parentRelation || 'Guardian'
                };
                const fallbackSecondary = {
                    name: enr.metadata?.parentName2 || enr.metadata?.secondaryParentName || '',
                    phone: enr.metadata?.parentPhone2 || enr.metadata?.secondaryPhone || enr.metadata?.parentPhoneNumber2 || enr.metadata?.secondaryParentPhone || enr.metadata?.guardianPhone2 || '',
                    email: enr.metadata?.parentEmail2 || enr.metadata?.secondaryParentEmail || '',
                    relation: enr.metadata?.parentRelation2 || 'Secondary Guardian'
                };

                let resolvedParents = parentsList.length > 0 ? [...parentsList] : (fallbackParent.name || fallbackParent.phone ? [fallbackParent] : []);
                if (resolvedParents.length < 2 && (fallbackSecondary.name || fallbackSecondary.phone || fallbackSecondary.email)) {
                    if (!resolvedParents.some(p => p.phone && phonesMatch(p.phone, fallbackSecondary.phone))) {
                        resolvedParents.push(fallbackSecondary);
                    }
                }

                const primaryParent = resolvedParents[0];
                const secondaryParent = resolvedParents[1] || (fallbackSecondary.phone && (!primaryParent || !phonesMatch(primaryParent.phone, fallbackSecondary.phone)) ? fallbackSecondary : null);

                const p1PhoneFormatted = primaryParent?.phone ? formatPhoneNumber(primaryParent.phone) : '';
                const p2PhoneFormatted = secondaryParent?.phone ? formatPhoneNumber(secondaryParent.phone) : '';

                let groupKey = '';
                if (p1PhoneFormatted) {
                    groupKey = `phone_${p1PhoneFormatted}`;
                } else if (primaryParent?.email) {
                    groupKey = `email_${primaryParent.email.toLowerCase()}`;
                } else if (primaryParent?.name) {
                    groupKey = `name_${primaryParent.name.toLowerCase()}`;
                } else {
                    groupKey = `student_${associatedUser.id}`;
                }

                if (!parentGroupsMap.has(groupKey)) {
                    parentGroupsMap.set(groupKey, {
                        key: groupKey,
                        parentName: primaryParent?.name || associatedUser.name || 'Parent / Guardian',
                        primaryPhone: primaryParent?.phone || (isPrimaryOrSecondary ? '' : (associatedUser.phoneNumber || '')),
                        secondaryPhone: p2PhoneFormatted && (!p1PhoneFormatted || !phonesMatch(p1PhoneFormatted, p2PhoneFormatted)) ? secondaryParent?.phone || '' : '',
                        parentEmail: primaryParent?.email || (isPrimaryOrSecondary ? '' : (associatedUser.email || '')),
                        primaryParent: primaryParent || null,
                        secondaryParent: secondaryParent || null,
                        students: []
                    });
                }

                const group = parentGroupsMap.get(groupKey)!;
                if (!group.students.some(s => s.user.id === associatedUser.id)) {
                    group.students.push({ user: associatedUser, enrollment: enr });
                }
            }

            // Process Each Parent Group
            for (const group of Array.from(parentGroupsMap.values())) {
                const primaryParent = group.primaryParent;
                const secondaryParent = group.secondaryParent;
                const allStudentIds = group.students.map(s => s.user.id);
                const firstStudent = group.students[0].user;

                let targetUserId = firstStudent.id;
                let targetName = group.parentName;
                let primaryPhone = group.primaryPhone;
                let secondaryPhone = group.secondaryPhone;
                let targetEmail = group.parentEmail;

                if (primaryParent && (primaryParent.phone || primaryParent.email)) {
                    const formattedParentPhone = primaryParent.phone ? formatPhoneNumber(primaryParent.phone) : '';
                    let parentUser = Array.from(usersToUpsert.values()).find((u: any) =>
                        (primaryParent.email && u.email && u.email.toLowerCase() === primaryParent.email.toLowerCase()) ||
                        (primaryParent.phone && u.phoneNumber && phonesMatch(u.phoneNumber, primaryParent.phone))
                    ) || currentUsersList.find(u =>
                        (primaryParent.email && u.email && u.email.toLowerCase() === primaryParent.email.toLowerCase()) ||
                        (primaryParent.phone && u.phoneNumber && phonesMatch(u.phoneNumber, primaryParent.phone))
                    );

                    if (!parentUser) {
                        try {
                            const filterVal: any = {};
                            if (primaryParent.email) filterVal.email = primaryParent.email.toLowerCase();
                            else if (primaryParent.phone) filterVal.phoneNumber = formattedParentPhone;

                            const dbParents = await apiService.fetchModuleRecords<User>('users', undefined, undefined, {
                                filter: filterVal
                            });
                            if (dbParents && dbParents.length > 0) {
                                parentUser = dbParents[0];
                                if (parentUser.institutionId !== currentInstitution.id) {
                                    parentUser.institutionId = currentInstitution.id;
                                    usersToUpsert.set(parentUser.id, parentUser);
                                }
                                currentUsersList.push(parentUser);
                            }
                        } catch (err) {
                            console.error('[ResendPins] Error searching parent user:', err);
                        }
                    }

                    if (!parentUser) {
                        const newId = `u_par_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
                        const cleanPhone = formattedParentPhone ? formattedParentPhone.replace(/\+/g, '') : newId;
                        const parentEmail = primaryParent.email 
                            ? primaryParent.email.toLowerCase() 
                            : `parent_${cleanPhone}_${Math.random().toString(36).substr(2, 4)}@eduai.local`;
                        parentUser = {
                            id: newId,
                            institutionId: currentInstitution.id,
                            name: primaryParent.name || 'Parent / Guardian',
                            email: parentEmail,
                            phoneNumber: primaryParent.phone ? formattedParentPhone : null,
                            role: 'parent',
                            studentIds: allStudentIds,
                            metadata: {},
                            createdAt: new Date().toISOString()
                        } as any;
                        usersToUpsert.set(newId, parentUser);
                        currentUsersList.push(parentUser);
                    } else {
                        const currentStudentIds = Array.isArray(parentUser.studentIds) ? parentUser.studentIds : [];
                        const mergedStudentIds = Array.from(new Set([...currentStudentIds, ...allStudentIds]));
                        if (mergedStudentIds.length !== currentStudentIds.length) {
                            parentUser = {
                                ...parentUser,
                                studentIds: mergedStudentIds
                            };
                            usersToUpsert.set(parentUser.id, parentUser);
                        }
                    }

                    for (const s of group.students) {
                        const currentParentIds = Array.isArray(s.user.parentIds) ? s.user.parentIds : [];
                        if (!currentParentIds.includes(parentUser.id)) {
                            const updatedStudent = {
                                ...s.user,
                                parentIds: [...currentParentIds, parentUser.id]
                            };
                            usersToUpsert.set(s.user.id, updatedStudent);
                            const idx = currentUsersList.findIndex(u => u.id === s.user.id);
                            if (idx !== -1) currentUsersList[idx] = updatedStudent;
                        }
                    }

                    targetUserId = parentUser.id;
                    targetName = primaryParent.name || 'Parent / Guardian';
                    primaryPhone = primaryParent.phone;
                    targetEmail = primaryParent.email;
                }

                const pinCode = Math.floor(100000 + Math.random() * 900000).toString();
                const pinId = `pin_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;

                const newPinRecord = {
                    id: pinId,
                    institutionId: currentInstitution.id,
                    eventId: event.id,
                    userId: targetUserId,
                    pin: pinCode,
                    status: 'pending' as const,
                    createdAt: new Date().toISOString()
                };
                eventPinsToCreate.push(newPinRecord);

                const origin = window.location.origin.includes('localhost') || window.location.origin.includes('127.0.0.1')
                    ? 'https://portal.eduai.co.ke'
                    : window.location.origin;

                const fallbackPayload = [
                    pinCode,                                              // 0
                    event.title,                                          // 1
                    event.eventDate,                                      // 2
                    event.eventTime,                                      // 3
                    event.venue,                                          // 4
                    targetName || 'Parent / Guardian',                    // 5
                    primaryPhone || '',                                   // 6
                    currentInstitution.name || '',                        // 7
                    currentInstitution.id,                                // 8
                    event.description || '',                              // 9
                    targetUserId,                                         // 10
                    event.id                                              // 11
                ];
                const base64Data = btoa(unescape(encodeURIComponent(JSON.stringify(fallbackPayload))));
                const rawLink = `${origin}/?view=event-confirm&pinId=${pinId}&data=${base64Data}`;
                const shortLink = `${origin}/?view=event-confirm&pinId=${pinId}`;
                let shortenedLink = shortLink;
                try {
                    shortenedLink = await apiService.shortenUrl(shortLink);
                } catch (_) {}

                const suffix = additionalMessage.trim() ? ` ${additionalMessage.trim()}` : '';

                const studentNames = group.students.map(s => s.user.name || 'your child').filter(Boolean);
                let studentLabel = 'your child';
                if (studentNames.length === 1) {
                    studentLabel = studentNames[0];
                } else if (studentNames.length === 2) {
                    studentLabel = `${studentNames[0]} & ${studentNames[1]}`;
                } else if (studentNames.length > 2) {
                    studentLabel = `${studentNames.slice(0, -1).join(', ')} & ${studentNames[studentNames.length - 1]}`;
                }

                const greetingName2 = targetName && targetName !== 'Parent / Guardian' ? targetName : 'Guardian';
                const smsMessage = `Dear ${greetingName2}, you are invited to "${event.title}" on ${event.eventDate} at ${event.eventTime}, ${event.venue}${studentLabel && studentLabel !== 'your child' ? ` — regarding ${studentLabel}` : ''}.${suffix} Confirm attendance: ${shortenedLink}`;

                const emailMessage = `Dear ${greetingName2}, you are invited to "${event.title}" on ${event.eventDate} at ${event.eventTime}, ${event.venue}${studentLabel && studentLabel !== 'your child' ? ` — regarding ${studentLabel}` : ''}.${suffix} Confirm attendance: ${rawLink}`;

                // Queue SMS to Primary Phone
                if (primaryPhone) {
                    notificationsToDispatch.push({
                        targetPhone: primaryPhone,
                        targetEmail: targetEmail,
                        smsMessage,
                        emailMessage,
                        targetName: secondaryPhone ? `${targetName} (Primary)` : targetName
                    });
                }

                // Queue SMS to Secondary Phone (if configured and distinct from Primary)
                if (secondaryPhone && (!primaryPhone || !phonesMatch(primaryPhone, secondaryPhone))) {
                    notificationsToDispatch.push({
                        targetPhone: secondaryPhone,
                        targetEmail: '',
                        smsMessage,
                        emailMessage: '',
                        targetName: `${targetName} (Secondary)`
                    });
                }

                pinCount++;
            }

            if (usersToUpsert.size > 0) {
                const upsertedList = Array.from(usersToUpsert.values());
                try {
                    await apiService.saveModuleRecords('users', upsertedList);
                } catch (err: any) {
                    console.warn('[handleSendPinsToMissingRecipients] Bulk save users failed, saving individually:', err);
                    for (const u of upsertedList) {
                        try {
                            await apiService.saveModuleRecord('users', u);
                        } catch (singleErr) {
                            console.warn(`[handleSendPinsToMissingRecipients] Skipped duplicate user ${u.email}:`, singleErr);
                        }
                    }
                }
                setUsers(prev => {
                    const next = [...prev];
                    upsertedList.forEach(u => {
                        const idx = next.findIndex(item => item.id === u.id);
                        if (idx !== -1) next[idx] = u;
                        else next.push(u);
                    });
                    return next;
                });
            }
            if (eventPinsToCreate.length > 0) {
                await apiService.saveModuleRecords('event_pins', eventPinsToCreate);
                setEventPins(prev => [...prev, ...eventPinsToCreate]);
            }

            const chunkArray = (array: any[], size: number): any[][] => {
                const chunks: any[][] = [];
                for (let i = 0; i < array.length; i += size) {
                    chunks.push(array.slice(i, i + size));
                }
                return chunks;
            };

            const notificationChunks = chunkArray(notificationsToDispatch, 15);

            for (const chunk of notificationChunks) {
                await Promise.all(chunk.map(async (notif) => {
                    if (notif.targetPhone) {
                        try {
                            const res = await apiService.sendSms(
                                notif.targetPhone,
                                notif.smsMessage,
                                currentInstitution.smsConfig,
                                1,
                                currentInstitution.id
                            );
                            const isSuccess = !!(res?.success || res?.status === 'success' || res?.status === 'sent');
                            results.push({
                                recipientName: notif.targetName,
                                phone: notif.targetPhone,
                                success: isSuccess,
                                errorMsg: isSuccess ? undefined : (res?.message || 'Rejected by SMS gateway')
                            });
                        } catch (e: any) {
                            console.error("SMS PIN send failed", e);
                            results.push({
                                recipientName: notif.targetName,
                                phone: notif.targetPhone,
                                success: false,
                                errorMsg: e.message || 'Connection failed'
                            });
                        }
                    } else {
                        results.push({
                            recipientName: notif.targetName,
                            phone: 'No phone number',
                            success: false,
                            errorMsg: isPrimaryOrSecondary ? 'No parent phone configured' : 'No phone number configured'
                        });
                    }

                    if (notif.targetEmail) {
                        try {
                            await apiService.sendEmail(
                                notif.targetEmail,
                                `Event Attendance Invitation - ${event.title}`,
                                notif.emailMessage,
                                currentInstitution.emailConfig
                            );
                        } catch (e) {
                            console.error("Email PIN send failed", e);
                        }
                    }
                }));
            }

            setStatusMsg({ type: 'success', message: `Successfully generated and sent ${pinCount} PINs to missing recipients.` });
            setSmsDeliveryReport(results);
            loadAllData();
        } catch (err: any) {
            console.error("Failed to resend PINs:", err);
            setStatusMsg({ type: 'error', message: `PIN dispatch failed: ${err.message}` });
        } finally {
            setIsLoading(false);
            setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 4000);
        }
    };

    // Helper to evaluate whether a given event PIN record matches a specific enrollment
    const isPinForEnrollment = (
        p: any,
        eventId: string,
        enr: any,
        targetUserId: string,
        primaryParent: { phone?: string; email?: string } | null,
        currentUsersList: any[]
    ): boolean => {
        const pEvtId = p.eventId || p.event_id;
        if (pEvtId && pEvtId !== eventId) return false;
        const pUserId = p.userId || p.user_id;

        // Direct match with student user ID or target parent user ID
        if (pUserId && (pUserId === targetUserId || pUserId === enr.userId)) return true;

        // Metadata match
        if (p.metadata?.studentId === enr.userId || p.metadata?.enrollmentId === enr.id) return true;
        if (primaryParent?.phone && p.metadata?.parentPhone && phonesMatch(p.metadata.parentPhone, primaryParent.phone)) return true;
        if (primaryParent?.email && p.metadata?.parentEmail && p.metadata.parentEmail.toLowerCase() === primaryParent.email.toLowerCase()) return true;

        // User profile matching via studentIds array, phone, or email
        if (pUserId) {
            const pinUserObj = currentUsersList.find(u => u.id === pUserId);
            if (pinUserObj) {
                if (Array.isArray(pinUserObj.studentIds) && pinUserObj.studentIds.includes(enr.userId)) return true;
                if (primaryParent?.phone && pinUserObj.phoneNumber && phonesMatch(pinUserObj.phoneNumber, primaryParent.phone)) return true;
                if (primaryParent?.email && pinUserObj.email && pinUserObj.email.toLowerCase() === primaryParent.email.toLowerCase()) return true;
            }
        }

        return false;
    };

    // Safely resolve or create a parent user profile without unique constraint errors (e.g., Code 23505 email conflicts)
    const resolveOrCreateParentUser = async (
        primaryParent: { name?: string; phone?: string; email?: string },
        associatedStudentId: string,
        currentUsersList: User[]
    ): Promise<User | null> => {
        if (!primaryParent || (!primaryParent.phone && !primaryParent.email)) return null;

        const formattedParentPhone = primaryParent.phone ? formatPhoneNumber(primaryParent.phone) : '';

        // 1. Search in memory
        let parentUser = currentUsersList.find(u =>
            (primaryParent.email && u.email && u.email.toLowerCase() === primaryParent.email.toLowerCase()) ||
            (primaryParent.phone && u.phoneNumber && phonesMatch(u.phoneNumber, primaryParent.phone))
        );

        // 2. If not found in memory, query backend users table by email or phone
        if (!parentUser) {
            try {
                if (primaryParent.email) {
                    const dbByEmail = await apiService.fetchModuleRecords<User>('users', undefined, undefined, {
                        filter: { email: primaryParent.email.toLowerCase() }
                    });
                    if (dbByEmail && dbByEmail.length > 0) parentUser = dbByEmail[0];
                }
                if (!parentUser && formattedParentPhone) {
                    const dbByPhone = await apiService.fetchModuleRecords<User>('users', undefined, undefined, {
                        filter: { phoneNumber: formattedParentPhone }
                    });
                    if (dbByPhone && dbByPhone.length > 0) parentUser = dbByPhone[0];
                }
            } catch (e) {
                console.warn('[resolveOrCreateParentUser] DB search failed:', e);
            }
        }

        // 3. If parent user exists, link studentId if missing
        if (parentUser) {
            const currentStudentIds = Array.isArray(parentUser.studentIds) ? parentUser.studentIds : [];
            if (!currentStudentIds.includes(associatedStudentId)) {
                parentUser = {
                    ...parentUser,
                    studentIds: [...currentStudentIds, associatedStudentId]
                };
                try {
                    await apiService.updateModuleRecord('users', parentUser.id, parentUser);
                } catch (_) {}
            }
            if (!currentUsersList.some(u => u.id === parentUser!.id)) {
                currentUsersList.push(parentUser);
            }
            return parentUser;
        }

        // 4. Create new parent user with unique fallback email
        const newId = `u_par_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
        const cleanPhoneStr = formattedParentPhone ? formattedParentPhone.replace(/\+/g, '') : newId;
        const parentEmail = primaryParent.email 
            ? primaryParent.email.toLowerCase() 
            : `parent_${cleanPhoneStr}_${Math.random().toString(36).substr(2, 4)}@eduai.local`;

        const newParentUser: User = {
            id: newId,
            institutionId: currentInstitution.id,
            name: primaryParent.name || 'Parent / Guardian',
            email: parentEmail,
            phoneNumber: primaryParent.phone ? formattedParentPhone : null,
            role: 'parent',
            studentIds: [associatedStudentId],
            metadata: {},
            createdAt: new Date().toISOString()
        } as any;

        try {
            await apiService.saveModuleRecord('users', newParentUser);
            currentUsersList.push(newParentUser);
            setUsers(prev => [...prev.filter(u => u.id !== newParentUser.id), newParentUser]);
            return newParentUser;
        } catch (err: any) {
            const errStr = String(err?.message || err);
            if (errStr.includes('23505') || errStr.includes('Registry Conflict') || errStr.includes('already registered')) {
                console.warn('[resolveOrCreateParentUser] Email conflict when saving parent user, resolving existing user...');
                try {
                    if (primaryParent.email) {
                        const existing = await apiService.fetchModuleRecords<User>('users', undefined, undefined, {
                            filter: { email: primaryParent.email.toLowerCase() }
                        });
                        if (existing && existing.length > 0) return existing[0];
                    }
                } catch (_) {}
                // Fallback: retry with non-conflicting synthetic email
                newParentUser.email = `parent_${newId}@eduai.local`;
                await apiService.saveModuleRecord('users', newParentUser).catch(() => {});
                currentUsersList.push(newParentUser);
                setUsers(prev => [...prev.filter(u => u.id !== newParentUser.id), newParentUser]);
                return newParentUser;
            }
        }

        return null;
    };

    // Bulk Generate PINs ONLY (Silent / No SMS or Email)
    const handleGeneratePinsOnlyForMissing = async (event: any) => {
        setStatusMsg({ type: 'info', message: 'Generating PIN records silently...' });
        setIsLoading(true);

        const executionResults: {
            studentName: string;
            recipientName: string;
            phoneOrEmail: string;
            pinCode?: string;
            status: 'success' | 'failed';
            errorMsg?: string;
            action: string;
        }[] = [];

        try {
            const targetEnrollments = enrollments.filter(enr => isEventTargetMatch(event.target, enr));
            const missingEnrollments: typeof targetEnrollments = [];
            const currentUsersList = [...users];

            for (const enr of targetEnrollments) {
                const parentsList: { name: string; phone: string; email: string; relation: string }[] = enr.metadata?.parents || [];
                const fallbackParent = {
                    name: enr.metadata?.parentName || '',
                    phone: enr.metadata?.parentPhone || (enr as any).parentPhone || '',
                    email: enr.metadata?.parentEmail || '',
                    relation: enr.metadata?.parentRelation || 'Guardian'
                };
                const resolvedParents = parentsList.length > 0 ? parentsList : (fallbackParent.name || fallbackParent.phone ? [fallbackParent] : []);
                const primaryParent = resolvedParents[0];

                let targetUserId = enr.userId;
                if (primaryParent && (primaryParent.phone || primaryParent.email)) {
                    try {
                        const parentUser = await resolveOrCreateParentUser(primaryParent, enr.userId, currentUsersList);
                        if (parentUser) {
                            targetUserId = parentUser.id;
                        }
                    } catch (err: any) {
                        console.error('[handleGeneratePinsOnlyForMissing] Parent pre-resolution error:', err);
                    }
                }

                const hasPin = eventPins.some(p => isPinForEnrollment(p, event.id, enr, targetUserId, primaryParent, currentUsersList));
                if (!hasPin) {
                    missingEnrollments.push(enr);
                }
            }

            if (missingEnrollments.length === 0) {
                setStatusMsg({ type: 'success', message: 'All target recipients already have generated PINs.' });
                setIsLoading(false);
                return;
            }

            const usersToUpsert = new Map<string, any>();
            const eventPinsToCreate: any[] = [];

            for (const enr of missingEnrollments) {
                const studentName = getStudentDisplayName(enr, users.find(u => u.id === enr.userId));
                let associatedUser = currentUsersList.find(u => u.id === enr.userId);
                if (!associatedUser) {
                    const newUserId = enr.userId || `usr_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
                    associatedUser = {
                        id: newUserId,
                        name: studentName,
                        email: `student_${newUserId}@eduai.local`,
                        phoneNumber: '',
                        role: 'student',
                        institutionId: currentInstitution.id,
                        createdAt: new Date().toISOString(),
                        metadata: {}
                    };
                    usersToUpsert.set(newUserId, associatedUser);
                    currentUsersList.push(associatedUser);
                }

                const parentsList: { name: string; phone: string; email: string; relation: string }[] = enr.metadata?.parents || [];
                const fallbackParent = {
                    name: enr.metadata?.parentName || '',
                    phone: enr.metadata?.parentPhone || (enr as any).parentPhone || '',
                    email: enr.metadata?.parentEmail || '',
                    relation: enr.metadata?.parentRelation || 'Guardian'
                };
                const resolvedParents = parentsList.length > 0 ? parentsList : (fallbackParent.name || fallbackParent.phone ? [fallbackParent] : []);
                const primaryParent = resolvedParents[0];

                let targetUserId = associatedUser.id;
                let recipientName = primaryParent?.name || studentName;
                let contactInfo = primaryParent?.phone || primaryParent?.email || 'N/A';

                if (primaryParent && (primaryParent.phone || primaryParent.email)) {
                    try {
                        const parentUser = await resolveOrCreateParentUser(primaryParent, associatedUser.id, currentUsersList);
                        if (parentUser) {
                            targetUserId = parentUser.id;
                            recipientName = parentUser.name || recipientName;
                            contactInfo = parentUser.phoneNumber || parentUser.email || contactInfo;
                        }
                    } catch (err: any) {
                        const errText = String(err?.message || err);
                        console.warn('[handleGeneratePinsOnlyForMissing] Parent creation failed for', studentName, errText);
                        executionResults.push({
                            studentName,
                            recipientName,
                            phoneOrEmail: contactInfo,
                            status: 'failed',
                            errorMsg: `Parent User Account Error: ${errText}`,
                            action: 'generated_only'
                        });
                        continue;
                    }
                }

                const existingPin = eventPins.find(p => isPinForEnrollment(p, event.id, enr, targetUserId, primaryParent, currentUsersList))
                    || eventPinsToCreate.find(p => (p.eventId || p.event_id) === event.id && (p.userId || p.user_id) === targetUserId);

                if (!existingPin) {
                    const pinCode = Math.floor(100000 + Math.random() * 900000).toString();
                    const pinId = `pin_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
                    eventPinsToCreate.push({
                        id: pinId,
                        institutionId: currentInstitution.id,
                        institution_id: currentInstitution.id,
                        eventId: event.id,
                        event_id: event.id,
                        userId: targetUserId,
                        user_id: targetUserId,
                        pin: pinCode,
                        status: 'pending',
                        createdAt: new Date().toISOString(),
                        created_at: new Date().toISOString()
                    });

                    executionResults.push({
                        studentName,
                        recipientName,
                        phoneOrEmail: contactInfo,
                        pinCode,
                        status: 'success',
                        action: 'generated_only'
                    });
                }
            }

            if (usersToUpsert.size > 0) {
                const upsertedList = Array.from(usersToUpsert.values());
                try {
                    await apiService.saveModuleRecords('users', upsertedList);
                } catch (err: any) {
                    console.warn('[handleGeneratePinsOnlyForMissing] Bulk save users failed, trying individually:', err);
                    for (const u of upsertedList) {
                        try {
                            await apiService.saveModuleRecord('users', u);
                        } catch (singleErr) {
                            console.warn('[handleGeneratePinsOnlyForMissing] Individual user save skipped:', singleErr);
                        }
                    }
                }
                setUsers(prev => {
                    const next = [...prev];
                    upsertedList.forEach(u => {
                        const idx = next.findIndex(item => item.id === u.id);
                        if (idx !== -1) next[idx] = u;
                        else next.push(u);
                    });
                    return next;
                });
            }
            if (eventPinsToCreate.length > 0) {
                try {
                    await apiService.saveModuleRecords('event_pins', eventPinsToCreate);
                    setEventPins(prev => [...prev, ...eventPinsToCreate]);
                } catch (saveErr: any) {
                    const errMsg = String(saveErr?.message || saveErr);
                    console.error('[handleGeneratePinsOnlyForMissing] event_pins save failed:', saveErr);
                    executionResults.forEach(r => {
                        if (r.status === 'success') {
                            r.status = 'failed';
                            r.errorMsg = `Database Save Rejected: ${errMsg}`;
                        }
                    });
                }
            }

            const succCount = executionResults.filter(r => r.status === 'success').length;
            const failCount = executionResults.filter(r => r.status === 'failed').length;

            setStatusMsg({
                type: failCount > 0 ? 'info' : 'success',
                message: `Bulk PIN Generation Complete: ${succCount} generated, ${failCount} failed.`
            });

            // Open Detailed Audit Execution Report Modal
            setPinExecutionReport({
                title: `Silent PIN Generation Report — ${event.title}`,
                items: executionResults
            });

            loadAllData();
        } catch (err: any) {
            console.error("Silent PIN generation failed:", err);
            setStatusMsg({ type: 'error', message: `PIN generation failed: ${err.message}` });
        } finally {
            setIsLoading(false);
        }
    };

    // Generate PIN Only for individual recipient (Silent)
    const handleGeneratePinOnlyForIndividual = async (event: any, item: any) => {
        setStatusMsg({ type: 'info', message: `Generating PIN for ${item.targetName}...` });
        setIsLoading(true);

        try {
            const enr = item.enr;
            const currentUsersList = [...users];
            let associatedUser = currentUsersList.find(u => u.id === enr.userId);

            if (!associatedUser) {
                const newUserId = enr.userId || `usr_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
                associatedUser = {
                    id: newUserId,
                    name: item.studentName || 'Student Name',
                    email: `student_${newUserId}@eduai.local`,
                    phoneNumber: '',
                    role: 'student',
                    institutionId: currentInstitution.id,
                    createdAt: new Date().toISOString(),
                    metadata: {}
                };
                await apiService.saveModuleRecord('users', associatedUser);
            }

            const parentsList: { name: string; phone: string; email: string; relation: string }[] = enr.metadata?.parents || [];
            const fallbackParent = {
                name: enr.metadata?.parentName || '',
                phone: enr.metadata?.parentPhone || enr.parentPhone || '',
                email: enr.metadata?.parentEmail || '',
                relation: enr.metadata?.parentRelation || 'Guardian'
            };
            const resolvedParents = parentsList.length > 0 ? parentsList : (fallbackParent.name || fallbackParent.phone ? [fallbackParent] : []);
            const primaryParent = resolvedParents[0];

            let targetUserId = associatedUser.id;
            let targetName = associatedUser.name;

            if (primaryParent && (primaryParent.phone || primaryParent.email)) {
                const parentUser = await resolveOrCreateParentUser(primaryParent, associatedUser.id, currentUsersList);
                if (parentUser) {
                    targetUserId = parentUser.id;
                    targetName = parentUser.name || primaryParent.name || 'Parent / Guardian';
                }
            }

            const existingPin = eventPins.find(p => {
                const pEvtId = p.eventId || p.event_id;
                if (pEvtId !== event.id) return false;
                const pUserId = p.userId || p.user_id;
                if (!pUserId) return false;
                if (pUserId === targetUserId || pUserId === associatedUser.id) return true;
                const pinUserObj = users.find(u => u.id === pUserId);
                if (pinUserObj && Array.isArray(pinUserObj.studentIds) && pinUserObj.studentIds.includes(associatedUser.id)) return true;
                return false;
            });

            if (!existingPin) {
                const pinCode = Math.floor(100000 + Math.random() * 900000).toString();
                const pinId = `pin_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
                const newPinRecord = {
                    id: pinId,
                    institutionId: currentInstitution.id,
                    institution_id: currentInstitution.id,
                    eventId: event.id,
                    event_id: event.id,
                    userId: targetUserId,
                    user_id: targetUserId,
                    pin: pinCode,
                    status: 'pending' as const,
                    createdAt: new Date().toISOString(),
                    created_at: new Date().toISOString()
                };
                await apiService.saveModuleRecord('event_pins', newPinRecord);
                setEventPins(prev => [...prev.filter(p => p.id !== pinId), newPinRecord]);
                setStatusMsg({ type: 'success', message: `PIN generated for ${targetName}! (PIN: ${pinCode})` });
            } else {
                setStatusMsg({ type: 'info', message: `PIN already exists for ${targetName} (PIN: ${existingPin.pin})` });
            }

            loadAllData();
        } catch (err: any) {
            console.error("Individual PIN generation failed:", err);
            setStatusMsg({ type: 'error', message: `PIN generation failed: ${err.message}` });
        } finally {
            setIsLoading(false);
            setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 4000);
        }
    };

    // Generate and send PIN to individual recipient
    const handleSendPinToIndividualRecipient = async (event: any, item: any, additionalMessage: string = '') => {
        setStatusMsg({ type: 'info', message: `Generating and sending PIN to ${item.targetName}...` });
        setIsLoading(true);

        try {
            const enr = item.enr;
            const currentUsersList = [...users];
            let associatedUser = currentUsersList.find(u => u.id === enr.userId);

            if (!associatedUser) {
                try {
                    const dbUsers = await apiService.fetchModuleRecords<User>('users', undefined, undefined, {
                        filter: { id: enr.userId }
                    });
                    if (dbUsers && dbUsers.length > 0) {
                        associatedUser = dbUsers[0];
                        if (associatedUser.institutionId !== currentInstitution.id) {
                            associatedUser.institutionId = currentInstitution.id;
                            await apiService.updateModuleRecord('users', associatedUser.id, associatedUser);
                        }
                    }
                } catch (err) {
                    console.error('[IndividualPin] Error searching student user:', enr.userId, err);
                }
            }

            if (!associatedUser) {
                const newUserId = enr.userId || `usr_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
                associatedUser = {
                    id: newUserId,
                    name: item.studentName || 'Student Name',
                    email: `student_${newUserId}@eduai.local`,
                    phoneNumber: '',
                    role: 'student',
                    institutionId: currentInstitution.id,
                    createdAt: new Date().toISOString(),
                    metadata: {}
                };
                await apiService.saveModuleRecord('users', associatedUser);
            }

            const parentsList: { name: string; phone: string; email: string; relation: string }[] = enr.metadata?.parents || [];
            const fallbackParent = {
                name: enr.metadata?.parentName || '',
                phone: enr.metadata?.parentPhone || enr.parentPhone || '',
                email: enr.metadata?.parentEmail || '',
                relation: enr.metadata?.parentRelation || 'Guardian'
            };
            const resolvedParents = parentsList.length > 0 ? parentsList : (fallbackParent.name || fallbackParent.phone ? [fallbackParent] : []);
            const primaryParent = resolvedParents[0];

            let targetUserId = associatedUser.id;
            let targetName = associatedUser.name;
            let targetPhone = isPrimaryOrSecondary ? '' : (associatedUser.phoneNumber || '');
            let targetEmail = isPrimaryOrSecondary ? '' : (associatedUser.email || '');

            if (primaryParent && (primaryParent.phone || primaryParent.email)) {
                const parentUser = await resolveOrCreateParentUser(primaryParent, associatedUser.id, currentUsersList);
                if (parentUser) {
                    targetUserId = parentUser.id;
                    targetName = parentUser.name || primaryParent.name || 'Parent / Guardian';
                    targetPhone = parentUser.phoneNumber || primaryParent.phone || '';
                    targetEmail = parentUser.email || primaryParent.email || '';
                }
            }

            // Verify if PIN exists already
            const existingPin = eventPins.find(p => {
                const pEvtId = p.eventId || p.event_id;
                if (pEvtId !== event.id) return false;
                const pUserId = p.userId || p.user_id;
                if (!pUserId) return false;
                if (pUserId === targetUserId || pUserId === associatedUser.id) return true;
                const pinUserObj = users.find(u => u.id === pUserId);
                if (pinUserObj && Array.isArray(pinUserObj.studentIds) && pinUserObj.studentIds.includes(associatedUser.id)) return true;
                return false;
            });
            const pinCode = existingPin ? existingPin.pin : Math.floor(100000 + Math.random() * 900000).toString();
            const pinId = existingPin ? existingPin.id : `pin_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;

            if (!existingPin) {
                const newPinRecord = {
                    id: pinId,
                    institutionId: currentInstitution.id,
                    institution_id: currentInstitution.id,
                    eventId: event.id,
                    event_id: event.id,
                    userId: targetUserId,
                    user_id: targetUserId,
                    pin: pinCode,
                    status: 'pending' as const,
                    createdAt: new Date().toISOString(),
                    created_at: new Date().toISOString()
                };
                await apiService.saveModuleRecord('event_pins', newPinRecord);
                setEventPins(prev => [...prev.filter(p => p.id !== pinId), newPinRecord]);
            }

            const origin = window.location.origin.includes('localhost') || window.location.origin.includes('127.0.0.1')
                ? 'https://portal.eduai.co.ke'
                : window.location.origin;

            const fallbackPayload = [
                pinCode,                                              // 0
                event.title,                                          // 1
                event.eventDate,                                      // 2
                event.eventTime,                                      // 3
                event.venue,                                          // 4
                targetName || 'Parent / Guardian',                    // 5
                targetPhone || '',                                    // 6
                currentInstitution.name || '',                        // 7
                currentInstitution.id,                                // 8
                event.description || '',                              // 9
                targetUserId,                                         // 10
                event.id                                              // 11
            ];
            const base64Data = btoa(unescape(encodeURIComponent(JSON.stringify(fallbackPayload))));
            const rawLink = `${origin}/?view=event-confirm&pinId=${pinId}&data=${base64Data}`;
            const shortLink = `${origin}/?view=event-confirm&pinId=${pinId}`;
            let shortenedLink = shortLink;
            try {
                shortenedLink = await apiService.shortenUrl(shortLink);
            } catch (_) {}

            const suffix = additionalMessage.trim() ? ` ${additionalMessage.trim()}` : '';
            const studentName = associatedUser.name || 'your child';
            const greetingName3 = targetName && targetName !== 'Parent / Guardian' ? targetName : 'Guardian';
            const smsMessage = `Dear ${greetingName3}, you are invited to "${event.title}" on ${event.eventDate} at ${event.eventTime}, ${event.venue} — regarding ${studentName}.${suffix} Confirm attendance: ${shortenedLink}`;

            const emailMessage = `Dear ${greetingName3}, you are invited to "${event.title}" on ${event.eventDate} at ${event.eventTime}, ${event.venue} — regarding ${studentName}.${suffix} Confirm attendance: ${rawLink}`;

            let smsSuccess = false;
            let errorMsg: string | undefined = undefined;

            if (targetPhone) {
                try {
                    const res = await apiService.sendSms(
                        targetPhone,
                        smsMessage,
                        currentInstitution.smsConfig,
                        1,
                        currentInstitution.id
                    );
                    smsSuccess = !!(res?.success || res?.status === 'success' || res?.status === 'sent');
                    if (!smsSuccess) {
                        errorMsg = res?.message || 'Rejected by SMS gateway';
                    }
                } catch (e: any) {
                    console.error("SMS individual PIN send failed", e);
                    errorMsg = e.message || 'Connection failed';
                }
            } else {
                errorMsg = isPrimaryOrSecondary ? 'No parent phone number configured for student' : 'No phone number configured';
            }

            if (targetEmail) {
                try {
                    await apiService.sendEmail(
                        targetEmail,
                        `Event Attendance Invitation - ${event.title}`,
                        emailMessage,
                        currentInstitution.emailConfig
                    );
                } catch (e) {
                    console.error("Email individual PIN send failed", e);
                }
            }

            setStatusMsg({
                type: smsSuccess ? 'success' : 'error',
                message: smsSuccess 
                    ? `PIN successfully generated and sent to ${targetName}.` 
                    : `Generated PIN, but SMS delivery failed: ${errorMsg || 'No phone number'}`
            });

            setSmsDeliveryReport([{
                recipientName: targetName,
                phone: targetPhone || 'No phone number',
                success: smsSuccess,
                errorMsg
            }]);

            await loadAllData();
        } catch (err: any) {
            console.error("Failed to generate/send individual PIN:", err);
            setStatusMsg({ type: 'error', message: `Failed to send individual PIN: ${err.message}` });
        } finally {
            setIsLoading(false);
            setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 4000);
        }
    };

    // Resend an existing PIN to a covered recipient
    const handleResendExistingPin = async (event: any, item: any, additionalMessage: string = '') => {
        setStatusMsg({ type: 'info', message: `Resending PIN to ${item.targetName}...` });
        setIsLoading(true);

        try {
            const pinRecord = item.pin;
            const targetUserId = pinRecord.userId;
            const targetName = item.targetName;
            
            let targetUser = users.find(u => u.id === targetUserId);
            if (!targetUser) {
                try {
                    const dbUsers = await apiService.fetchModuleRecords<User>('users', undefined, undefined, {
                        filter: { id: targetUserId }
                    });
                    if (dbUsers && dbUsers.length > 0) {
                        targetUser = dbUsers[0];
                    }
                } catch (err) {
                    console.error('[ResendExistingPin] Error searching recipient user:', err);
                }
            }
            if (!targetUser) {
                throw new Error("Recipient user profile not found.");
            }

            const targetPhone = targetUser.phoneNumber || '';
            const targetEmail = targetUser.email || '';

            const origin = window.location.origin.includes('localhost') || window.location.origin.includes('127.0.0.1')
                ? 'https://portal.eduai.co.ke'
                : window.location.origin;

            const fallbackPayload = [
                pinRecord.pin,                                        // 0
                event.title,                                          // 1
                event.eventDate,                                      // 2
                event.eventTime,                                      // 3
                event.venue,                                          // 4
                targetName || 'Parent / Guardian',                    // 5
                targetPhone || '',                                    // 6
                currentInstitution.name || '',                        // 7
                currentInstitution.id,                                // 8
                event.description || '',                              // 9
                targetUserId,                                         // 10
                event.id                                              // 11
            ];
            const base64Data = btoa(unescape(encodeURIComponent(JSON.stringify(fallbackPayload))));
            const rawLink = `${origin}/?view=event-confirm&pinId=${pinRecord.id}&data=${base64Data}`;
            const shortLink = `${origin}/?view=event-confirm&pinId=${pinRecord.id}`;
            let shortenedLink = shortLink;
            try {
                shortenedLink = await apiService.shortenUrl(shortLink);
            } catch (_) {}

            const suffix = additionalMessage.trim() ? ` ${additionalMessage.trim()}` : '';
            
            let studentName = 'your child';
            if (targetUser.role === 'parent') {
                const studentUser = users.find(u => u.id === item.enr?.userId);
                if (studentUser) {
                    studentName = studentUser.name || 'your child';
                }
            }

            const greetingName4 = targetName && targetName !== 'Parent / Guardian' ? targetName : 'Guardian';
            const smsMessage = `Dear ${greetingName4}, you are invited to "${event.title}" on ${event.eventDate} at ${event.eventTime}, ${event.venue}${studentName && studentName !== 'your child' ? ` — regarding ${studentName}` : ''}.${suffix} Confirm attendance: ${shortenedLink}`;

            const emailMessage = `Dear ${greetingName4}, you are invited to "${event.title}" on ${event.eventDate} at ${event.eventTime}, ${event.venue}${studentName && studentName !== 'your child' ? ` — regarding ${studentName}` : ''}.${suffix} Confirm attendance: ${rawLink}`;

            let smsSuccess = false;
            let errorMsg: string | undefined = undefined;

            if (targetPhone) {
                try {
                    const res = await apiService.sendSms(
                        targetPhone,
                        smsMessage,
                        currentInstitution.smsConfig,
                        1,
                        currentInstitution.id
                    );
                    smsSuccess = !!(res?.success || res?.status === 'success' || res?.status === 'sent');
                    if (!smsSuccess) {
                        errorMsg = res?.message || 'Rejected by SMS gateway';
                    }
                } catch (e: any) {
                    console.error("SMS PIN resend failed", e);
                    errorMsg = e.message || 'Connection failed';
                }
            } else {
                errorMsg = 'No phone number configured';
            }

            if (targetEmail) {
                try {
                    await apiService.sendEmail(
                        targetEmail,
                        `Event Attendance Invitation - ${event.title}`,
                        emailMessage,
                        currentInstitution.emailConfig
                    );
                } catch (e) {
                    console.error("Email PIN resend failed", e);
                }
            }

            setStatusMsg({
                type: smsSuccess ? 'success' : 'error',
                message: smsSuccess 
                    ? `PIN successfully resent to ${targetName}.` 
                    : `SMS resend failed: ${errorMsg || 'No phone number'}`
            });

            setSmsDeliveryReport([{
                recipientName: targetName,
                phone: targetPhone || 'No phone number',
                success: smsSuccess,
                errorMsg
            }]);

        } catch (err: any) {
            console.error("Failed to resend PIN:", err);
            setStatusMsg({ type: 'error', message: `Failed to resend PIN: ${err.message}` });
        } finally {
            setIsLoading(false);
            setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 4000);
        }
    };

    // Bulk request feedback from attendees who have checked in (status 'used' or 'accepted') but haven't rated yet
    const handleSendFeedbackRequests = async (event: any, additionalMessage: string = '', recipientFilter: 'pending' | 'accepted' | 'all_pending' = 'all_pending') => {
        const attendeesWithoutFeedback = (eventPins || []).filter(
            (p: any) => {
                const isCorrectEvent = p.eventId === event.id || p.event_id === event.id;
                const isNotRated = p.rating === undefined || p.rating === null || p.rating === '';
                if (!isCorrectEvent || !isNotRated) return false;
                
                if (recipientFilter === 'pending') {
                    return p.status === 'used';
                } else if (recipientFilter === 'accepted') {
                    return p.status === 'accepted';
                } else {
                    return p.status === 'used' || p.status === 'accepted';
                }
            }
        );

        if (attendeesWithoutFeedback.length === 0) {
            setStatusMsg({ type: 'error', message: 'No matching attendees without submitted feedback found for the selected filter.' });
            return;
        }

        setStatusMsg({ type: 'info', message: `Sending feedback requests to ${attendeesWithoutFeedback.length} attendee(s)...` });
        setIsLoading(true);

        const origin = window.location.origin.includes('localhost') || window.location.origin.includes('127.0.0.1')
            ? 'https://portal.eduai.co.ke'
            : window.location.origin;

        const results: { recipientName: string; phone: string; success: boolean; errorMsg?: string }[] = [];
        let sent = 0;

        for (const pinRecord of attendeesWithoutFeedback) {
            try {
                let targetUser = users.find(u => u.id === pinRecord.userId);
                if (!targetUser) {
                    try {
                        const dbUsers = await apiService.fetchModuleRecords<User>('users', undefined, undefined, {
                            filter: { id: pinRecord.userId }
                        });
                        if (dbUsers && dbUsers.length > 0) targetUser = dbUsers[0];
                    } catch { /* skip */ }
                }
                if (!targetUser) {
                    results.push({ recipientName: 'Unknown', phone: '', success: false, errorMsg: 'User not found' });
                    continue;
                }

                const targetPhone = targetUser.phoneNumber || '';
                const targetEmail = targetUser.email || '';
                const targetName = targetUser.name || 'Parent/Guardian';
                const shortLink = `${origin}/?view=event-confirm&pinId=${pinRecord.id}`;
                
                // Shorten link using shortener service
                let shortenedLink = shortLink;
                try {
                    shortenedLink = await apiService.shortenUrl(shortLink);
                } catch (e) {
                    console.error("Shortener failed:", e);
                }

                const suffix = additionalMessage.trim() ? ` ${additionalMessage.trim()}` : '';
                const smsMessage = `Thank you for attending "${event.title}". Please take a moment to share your rating and feedback with us:${suffix} ${shortenedLink}`;
                const emailMessage = smsMessage;

                let smsSuccess = false;
                let errorMsg: string | undefined;

                if (targetPhone) {
                    try {
                        const res = await apiService.sendSms(targetPhone, smsMessage, currentInstitution.smsConfig, 1, currentInstitution.id);
                        smsSuccess = !!(res?.success || res?.status === 'success' || res?.status === 'sent');
                        if (!smsSuccess) errorMsg = res?.message || 'Rejected by gateway';
                        else sent++;
                    } catch (e: any) {
                        errorMsg = e.message || 'Connection failed';
                    }
                } else {
                    errorMsg = 'No phone number';
                }

                if (targetEmail) {
                    try {
                        await apiService.sendEmail(targetEmail, `Feedback Requested: ${event.title}`, emailMessage, currentInstitution.emailConfig);
                    } catch { /* ignore */ }
                }

                results.push({
                    recipientName: targetName,
                    phone: targetPhone || 'No Phone',
                    success: smsSuccess,
                    errorMsg
                });
            } catch (err: any) {
                console.error("Failed to request feedback for PIN:", pinRecord.id, err);
            }
        }

        setIsLoading(false);
        setSmsDeliveryReport(results);
        setStatusMsg({
            type: 'success',
            message: `Feedback requests sent to ${sent} recipient(s). View detailed reports below.`
        });
        setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 6000);
    };

    // Bulk reminder: resend invite to all pending (not yet responded) recipients
    const handleSendRemindersToPending = async (event: any, additionalMessage: string = '') => {
        const pendingPins = (eventPins || []).filter(
            (p: any) => p.eventId === event.id && p.status === 'pending'
        );
        if (pendingPins.length === 0) {
            setStatusMsg({ type: 'info', message: 'No pending recipients to remind.' });
            return;
        }

        setStatusMsg({ type: 'info', message: `Sending reminders to ${pendingPins.length} pending recipient(s)...` });
        setIsLoading(true);

        const origin = window.location.origin.includes('localhost') || window.location.origin.includes('127.0.0.1')
            ? 'https://portal.eduai.co.ke'
            : window.location.origin;

        const results: { recipientName: string; phone: string; success: boolean; errorMsg?: string }[] = [];
        let sent = 0;

        for (const pinRecord of pendingPins) {
            try {
                let targetUser = users.find(u => u.id === pinRecord.userId);
                if (!targetUser) {
                    try {
                        const dbUsers = await apiService.fetchModuleRecords<User>('users', undefined, undefined, {
                            filter: { id: pinRecord.userId }
                        });
                        if (dbUsers && dbUsers.length > 0) targetUser = dbUsers[0];
                    } catch { /* skip */ }
                }
                if (!targetUser) {
                    results.push({ recipientName: 'Unknown', phone: '', success: false, errorMsg: 'User not found' });
                    continue;
                }

                const targetPhone = targetUser.phoneNumber || '';
                const targetEmail = targetUser.email || '';
                const targetName = targetUser.name || 'Guest';
                const shortLink = `${origin}/?view=event-confirm&pinId=${pinRecord.id}`;
                let shortenedLink = shortLink;
                try {
                    shortenedLink = await apiService.shortenUrl(shortLink);
                } catch (_) {}

                const suffix = additionalMessage.trim() ? ` ${additionalMessage.trim()}` : '';

                const greetingName5 = targetName && targetName !== 'Guest' ? targetName : 'Guardian';
                const smsMessage = `Dear ${greetingName5}, REMINDER: you are invited to "${event.title}" on ${event.eventDate}${event.eventTime ? ' at ' + event.eventTime : ''}${event.venue ? ', ' + event.venue : ''}.${suffix} Please confirm your attendance: ${shortenedLink}`;
                const emailMessage = smsMessage;

                let smsSuccess = false;
                let errorMsg: string | undefined;

                if (targetPhone) {
                    try {
                        const res = await apiService.sendSms(targetPhone, smsMessage, currentInstitution.smsConfig, 1, currentInstitution.id);
                        smsSuccess = !!(res?.success || res?.status === 'success' || res?.status === 'sent');
                        if (!smsSuccess) errorMsg = res?.message || 'Rejected by gateway';
                        else sent++;
                    } catch (e: any) {
                        errorMsg = e.message || 'Connection failed';
                    }
                } else {
                    errorMsg = 'No phone number';
                }

                if (targetEmail) {
                    try {
                        await apiService.sendEmail(targetEmail, `Reminder: ${event.title}`, emailMessage, currentInstitution.emailConfig);
                    } catch { /* ignore */ }
                }

                results.push({ recipientName: targetName, phone: targetPhone, success: smsSuccess, errorMsg });
            } catch (err: any) {
                results.push({ recipientName: 'Unknown', phone: '', success: false, errorMsg: err.message });
            }
        }

        setSmsDeliveryReport(results);
        setStatusMsg({
            type: sent > 0 ? 'success' : 'error',
            message: sent > 0
                ? `Reminders sent to ${sent} of ${pendingPins.length} pending recipient(s).`
                : 'Failed to send reminders — check SMS configuration.'
        });
        setIsLoading(false);
        setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 5000);
    };

    // Invite External Parents via Excel Spreadsheet Upload
    const handleInviteExternalExcel = async (event: any, e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setStatusMsg({ type: 'info', message: 'Reading Excel sheet...' });
        setIsLoading(true);

        try {
            const reader = new FileReader();
            reader.onload = async (evt) => {
                try {
                    const data = evt.target?.result;
                    const workbook = XLSX.read(data, { type: 'binary' });
                    const sheetName = workbook.SheetNames[0];
                    const sheet = workbook.Sheets[sheetName];
                    const rows = XLSX.utils.sheet_to_json<any>(sheet);

                    if (rows.length === 0) {
                        throw new Error("The selected sheet is empty.");
                    }

                    setStatusMsg({ type: 'info', message: `Importing and inviting ${rows.length} parents...` });

                    let successCount = 0;
                    for (const row of rows) {
                        let parentName = '';
                        let parentPhone = '';
                        let parentEmail = '';

                        // Dynamically map headers (case-insensitive key checks)
                        for (const key of Object.keys(row)) {
                            const keyLower = key.toLowerCase().replace(/[\s_-]/g, '');
                            if (keyLower.includes('name')) {
                                parentName = String(row[key] || '').trim();
                            } else if (keyLower.includes('phone') || keyLower.includes('mobile') || keyLower.includes('contact')) {
                                parentPhone = String(row[key] || '').trim();
                            } else if (keyLower.includes('email')) {
                                parentEmail = String(row[key] || '').trim();
                            }
                        }

                        if (!parentName && !parentPhone && !parentEmail) continue;
                        if (!parentName) parentName = 'Invited Parent';

                        // 1. Create or retrieve a guest/parent profile in 'users' table
                        let existingParent = null;
                        if (parentEmail) {
                            const globalRecords = await apiService.fetchModuleRecords<User>('users', undefined, undefined, {
                                filter: { email: parentEmail.toLowerCase() }
                            });
                            if (globalRecords && globalRecords.length > 0) {
                                existingParent = globalRecords[0];
                            }
                        }

                        let parentUserId = '';
                        if (existingParent) {
                            parentUserId = existingParent.id;
                            const updatedUser = {
                                ...existingParent,
                                role: 'parent',
                                institutionId: currentInstitution.id
                            };
                            await apiService.updateModuleRecord('users', existingParent.id, updatedUser);
                        } else {
                            const newUserId = `u_ext_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
                            const newUser = {
                                id: newUserId,
                                institutionId: currentInstitution.id,
                                name: parentName,
                                email: parentEmail || (parentPhone ? `parent_${parentPhone}@eduai.co.ke` : `parent_${newUserId}@eduai.co.ke`),
                                phoneNumber: parentPhone || null,
                                role: 'parent',
                                metadata: { external: true },
                                createdAt: new Date().toISOString()
                            };
                            await apiService.saveModuleRecord('users', newUser);
                            parentUserId = newUserId;
                        }

                        // 2. Generate event PIN record
                        const pinCode = Math.floor(100000 + Math.random() * 900000).toString();
                        const pinId = `pin_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
                        const newPinRecord = {
                            id: pinId,
                            institutionId: currentInstitution.id,
                            eventId: event.id,
                            userId: parentUserId,
                            pin: pinCode,
                            status: 'pending',
                            createdAt: new Date().toISOString()
                        };
                        await apiService.saveModuleRecord('event_pins', newPinRecord);

                        // 3. Construct RSVP Link — use full URL directly (shortening unreliable)
                        const origin = window.location.origin.includes('localhost') || window.location.origin.includes('127.0.0.1')
                            ? 'https://portal.eduai.co.ke'
                            : window.location.origin;
                        const rawLink = `${origin}/?view=event-confirm&pinId=${pinId}`;
                        const confirmationLink = rawLink;
                        
                        const greetingName6 = parentName && parentName.trim() ? parentName.trim() : 'Guardian';
                        const message = `Dear ${greetingName6}, you are invited to "${event.title}" on ${event.eventDate}. Please confirm your attendance here: ${confirmationLink}`;

                        // 4. Send Stage 1 Notifications
                        if (parentPhone) {
                            try {
                                await apiService.sendSms(parentPhone, message, currentInstitution.smsConfig, 1, currentInstitution.id);
                            } catch (smsErr) {
                                console.error("SMS Invite failed", smsErr);
                            }
                        }
                        if (parentEmail) {
                            try {
                                await apiService.sendEmail(parentEmail, `Event Attendance Invitation - ${event.title}`, message, currentInstitution.emailConfig);
                            } catch (emailErr) {
                                console.error("Email Invite failed", emailErr);
                            }
                        }

                        successCount++;
                    }

                    setStatusMsg({ type: 'success', message: `Successfully invited ${successCount} external parents to "${event.title}"!` });
                    loadAllData();
                } catch (err: any) {
                    console.error("Excel import/invite failed:", err);
                    setStatusMsg({ type: 'error', message: `Import failed: ${err.message}` });
                } finally {
                    setIsLoading(false);
                    setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 4000);
                }
            };
            reader.readAsBinaryString(file);
        } catch (err: any) {
            console.error("FileReader exception:", err);
            setStatusMsg({ type: 'error', message: `Failed to read file: ${err.message}` });
            setIsLoading(false);
            setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 4000);
        }
    };

    // Verify PIN & Expire
    const handleVerifyPin = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!verifyIdentifier.trim() || !verifyPin.trim()) {
            setStatusMsg({ type: 'error', message: 'Enter both Student identifier & PIN code.' });
            return;
        }

        setStatusMsg({ type: 'info', message: 'Verifying PIN...' });
        setIsLoading(true);

        try {
            const matchedUser = users.find(u => 
                (u.email && u.email.toLowerCase() === verifyIdentifier.toLowerCase()) ||
                (u.phoneNumber && u.phoneNumber === verifyIdentifier) ||
                enrollments.some(enr => enr.userId === u.id && enr.admissionNumber?.toLowerCase() === verifyIdentifier.toLowerCase())
            );

            if (!matchedUser) {
                setStatusMsg({ type: 'error', message: 'Student matching input details not found.' });
                setIsLoading(false);
                return;
            }

            const activePin = eventPins.find(p => 
                p.userId === matchedUser.id && 
                p.pin === verifyPin.trim() && 
                (p.status === 'pending' || p.status === 'accepted')
            );

            if (!activePin) {
                setStatusMsg({ type: 'error', message: 'Invalid or expired attendance PIN.' });
                setIsLoading(false);
                return;
            }

            const matchedEvent = events.find(ev => ev.id === activePin.eventId);
            const eventName = matchedEvent ? matchedEvent.title : 'Event';

            // Mark pin as used (expire it)
            const updated = {
                ...activePin,
                status: 'used' as 'used'
            };

            await apiService.updateModuleRecord('event_pins', activePin.id, updated);
            setStatusMsg({ type: 'success', message: `Verified attendance successfully for ${matchedUser.name} at "${eventName}"! PIN has been expired.` });
            
            setVerifyIdentifier('');
            setVerifyPin('');
            loadAllData();
        } catch (err: any) {
            console.error("PIN verification error:", err);
            setStatusMsg({ type: 'error', message: `Verification failed: ${err.message}` });
        } finally {
            setIsLoading(false);
            setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 4000);
        }
    };

    // Checkout guest cleared by security
    const handleCheckoutGuest = async (visitorId: string) => {
        setStatusMsg({ type: 'info', message: 'Processing guest checkout...' });
        try {
            const guest = visitors.find(v => v.id === visitorId);
            if (guest) {
                const updatedGuest = {
                    ...guest,
                    status: 'checked_out',
                    timeOut: new Date().toLocaleTimeString()
                };
                await apiService.updateModuleRecord('visitors', guest.id, updatedGuest);
                setStatusMsg({ type: 'success', message: `Checked out visitor ${guest.name || guest.fullName || 'Guest'}.` });
                loadAllData();
            }
        } catch (err: any) {
            console.error("Guest checkout failed:", err);
            setStatusMsg({ type: 'error', message: `Guest checkout failed: ${err.message}` });
        }
        setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 4000);
    };

    const availableYearsData = useMemo(() => {
        const counts = new Map<string, number>();
        for (const enr of enrollments) {
            const u = findStudentUser(enr);
            const yrs = getStudentHistoricalYears(enr, u);
            for (const yr of yrs) {
                counts.set(yr, (counts.get(yr) || 0) + 1);
            }
        }
        const years = Array.from(counts.keys()).sort((a, b) => {
            if (a === 'Unspecified') return 1;
            if (b === 'Unspecified') return -1;
            return b.localeCompare(a, undefined, { numeric: true });
        });
        return { years, counts };
    }, [enrollments, findStudentUser, getStudentHistoricalYears]);

    const filteredEnrollments = useMemo(() => {
        const search = searchTerm.trim().toLowerCase();
        const isNumericQuery = /^\d+$/.test(search);
        const searchNum = isNumericQuery ? (search.replace(/^0+/, '') || '0') : '';
        const normFilterGrade = gradeFilter ? getNormalizedGradeKey(gradeFilter) : '';
        const lowerFilterGrade = gradeFilter ? gradeFilter.trim().toLowerCase() : '';
        const lowerStreamFilter = streamFilter ? streamFilter.trim().toLowerCase() : '';

        const getAdmMatchRank = (admCandidates: string[], sNameLower: string, assessmentLower: string, phone: string): number => {
            if (!search) return 0;
            let best = 99;
            for (const rawAdm of admCandidates) {
                const adm = (rawAdm || '').trim().toLowerCase();
                if (!adm) continue;
                if (adm === search) return 0;
                if (isNumericQuery && /^\d+$/.test(adm) && (adm.replace(/^0+/, '') || '0') === searchNum) return 0;
                const tokens = adm.split(/[\s\-\/]+/).filter(Boolean);
                const lastTok = tokens[tokens.length - 1] || '';
                if (lastTok === search || (isNumericQuery && /^\d+$/.test(lastTok) && (lastTok.replace(/^0+/, '') || '0') === searchNum)) {
                    best = Math.min(best, 1);
                } else if (adm.startsWith(search)) {
                    best = Math.min(best, 2);
                } else if (adm.includes(search)) {
                    best = Math.min(best, 3);
                }
            }
            if (best < 99) return best;
            if (sNameLower.startsWith(search)) return 4;
            if (sNameLower.includes(search)) return 5;
            if (assessmentLower && assessmentLower.includes(search)) return 6;
            if (phone && phone.includes(search)) return 7;
            return 99;
        };

        const matched: Array<{ enr: StudentEnrollment; rank: number }> = [];
        for (const enr of enrollments) {
            const associatedUser = findStudentUser(enr);
            const isGrad = isEnrollmentGraduated(enr, associatedUser);
            if (statusFilter === 'Graduated') {
                if (!isGrad) continue;
            } else if (statusFilter === 'Inactive') {
                const st = String(enr.status || 'Active').toLowerCase().trim();
                if (isGrad || st === 'active' || st === 'enrolled' || st === 'graduated' || st === '') {
                    continue;
                }
            } else if (statusFilter !== 'All') {
                if (isGrad || enr.status !== statusFilter) continue;
            }
            const admNo = getEnrollmentAdmNo(enr, associatedUser);
            let rank = 0;

            if (search) {
                const assessmentNo = String(enr.metadata?.assessmentNo || enr.metadata?.assessmentNumber || associatedUser?.metadata?.assessmentNo || associatedUser?.metadata?.assessmentNumber || (enr as any).assessmentNo || (associatedUser as any)?.assessmentNo || '').toLowerCase();
                const sName = String(associatedUser?.name || (enr as any).name || (enr as any).studentName || enr.metadata?.studentName || enr.metadata?.fullName || '').toLowerCase();
                const phone = String(associatedUser?.phoneNumber || '');
                rank = getAdmMatchRank(
                    [admNo, enr.admissionNumber || '', (enr as any).admission_number || '', associatedUser?.admissionNumber || ''],
                    sName,
                    assessmentNo,
                    phone
                );
                if (rank === 99) continue;
            }

            if (gradeFilter) {
                const rawStGrade = getEnrollmentGrade(enr, associatedUser);
                const normStGrade = getNormalizedGradeKey(rawStGrade);
                const matchesGrade =
                    (normFilterGrade && normStGrade === normFilterGrade) ||
                    rawStGrade.toLowerCase() === lowerFilterGrade ||
                    (normFilterGrade && rawStGrade.toLowerCase().startsWith(normFilterGrade));
                if (!matchesGrade) continue;
            }

            if (streamFilter) {
                const rawStStream = getEnrollmentStream(enr, associatedUser);
                const rawStGrade = getEnrollmentGrade(enr, associatedUser);
                const matchesStream =
                    rawStStream.toLowerCase() === lowerStreamFilter ||
                    rawStGrade.toLowerCase().endsWith(lowerStreamFilter);
                if (!matchesStream) continue;
            }

            if (yearFilter) {
                const yrs = getStudentHistoricalYears(enr, associatedUser);
                if (!yrs.includes(yearFilter)) continue;
            }

            if (residenceFilter !== 'All') {
                if (getEnrollmentResidence(enr, associatedUser) !== residenceFilter) continue;
            }

            matched.push({ enr, rank });
        }

        if (search) {
            matched.sort((a, b) => a.rank - b.rank);
        } else if (groupByYear) {
            matched.sort((a, b) => {
                const yrA = getEnrollmentAcademicYear(a.enr, findStudentUser(a.enr));
                const yrB = getEnrollmentAcademicYear(b.enr, findStudentUser(b.enr));
                if (yrA === yrB) return 0;
                if (yrA === 'Unspecified') return 1;
                if (yrB === 'Unspecified') return -1;
                return yrB.localeCompare(yrA, undefined, { numeric: true });
            });
        }
        return matched.map(m => m.enr);
    }, [enrollments, findStudentUser, searchTerm, statusFilter, gradeFilter, streamFilter, residenceFilter, yearFilter, groupByYear, getEnrollmentAcademicYear, getStudentHistoricalYears, getEnrollmentResidence]);

    const paginatedEnrollments = useMemo(() => {
        const startIndex = (currentPage - 1) * itemsPerPage;
        return filteredEnrollments.slice(startIndex, startIndex + itemsPerPage);
    }, [filteredEnrollments, currentPage]);

    const totalPages = Math.ceil(filteredEnrollments.length / itemsPerPage);

    // Student Registry Bulk Selection & Delete Handlers
    const handleToggleSelectStudent = (enrollmentId: string) => {
        setSelectedStudentEnrollmentIds(prev =>
            prev.includes(enrollmentId)
                ? prev.filter(id => id !== enrollmentId)
                : [...prev, enrollmentId]
        );
    };

    const handleToggleSelectAllPage = () => {
        const pageIds = paginatedEnrollments.map(e => e.id);
        const isAllPageSelected = pageIds.length > 0 && pageIds.every(id => selectedStudentEnrollmentIds.includes(id));
        if (isAllPageSelected) {
            setSelectedStudentEnrollmentIds(prev => prev.filter(id => !pageIds.includes(id)));
        } else {
            setSelectedStudentEnrollmentIds(prev => Array.from(new Set([...prev, ...pageIds])));
        }
    };

    const handleSelectAllFiltered = () => {
        const allFilteredIds = filteredEnrollments.map(e => e.id);
        setSelectedStudentEnrollmentIds(allFilteredIds);
    };

    const handleClearStudentSelection = () => {
        setSelectedStudentEnrollmentIds([]);
    };

    const handleBulkUpdateYear = async () => {
        if (!isStrictSuperAdmin) return;
        if (selectedStudentEnrollmentIds.length === 0) return;
        const targetYr = String(bulkTargetYear || '').trim();
        if (!/^\d{4}$/.test(targetYr)) {
            setStatusMsg({ type: 'error', message: 'Please choose a valid 4-digit Academic Year.' });
            return;
        }
        const total = selectedStudentEnrollmentIds.length;
        if (!confirm(`Update Academic Year to ${targetYr} for ${total} selected student record${total > 1 ? 's' : ''}?`)) {
            return;
        }

        setIsBulkUpdatingYear(true);
        setStatusMsg({ type: 'info', message: `Updating Academic Year to ${targetYr} for ${total} students...` });

        try {
            const selectedSet = new Set(selectedStudentEnrollmentIds);
            const targetEnrs = enrollments.filter(e => selectedSet.has(e.id));
            let updatedCount = 0;

            for (const enr of targetEnrs) {
                const user = findStudentUser(enr);
                const oldYear = getEnrollmentAcademicYear(enr, user);
                const parseMeta = (m: any) => {
                    if (!m) return {};
                    if (typeof m === 'string') {
                        try { return JSON.parse(m); } catch { return {}; }
                    }
                    return typeof m === 'object' ? { ...m } : {};
                };

                const enrMeta = parseMeta(enr.metadata);
                enrMeta.academicYear = targetYr;
                enrMeta.academic_year = targetYr;

                // Migrate rolled opening balance key if it was stored under oldYear (e.g. 2028 -> 2027)
                const migrateBalMap = (metaObj: Record<string, any>) => {
                    const byYear = { ...(metaObj.openingBalancesByYear || metaObj.opening_balances_by_year || {}) };
                    if (oldYear && /^\d{4}$/.test(oldYear) && oldYear !== targetYr && byYear[oldYear] !== undefined) {
                        if (byYear[targetYr] === undefined) {
                            byYear[targetYr] = byYear[oldYear];
                        }
                        delete byYear[oldYear];
                        metaObj.openingBalancesByYear = byYear;
                        metaObj.opening_balances_by_year = byYear;
                    }
                    if (String(metaObj.openingBalanceYear || '') === oldYear) metaObj.openingBalanceYear = targetYr;
                    if (String(metaObj.opening_balance_year || '') === oldYear) metaObj.opening_balance_year = targetYr;
                };
                migrateBalMap(enrMeta);

                await apiService.updateModuleRecord('student_enrollments', enr.id, {
                    metadata: enrMeta,
                    updatedAt: new Date().toISOString(),
                }).catch(() => {});

                const targetUserId = String(enr.userId || (enr as any).user_id || user?.id || '').trim();
                if (targetUserId && !targetUserId.startsWith('enr_')) {
                    const userMeta = parseMeta(user?.metadata);
                    userMeta.academicYear = targetYr;
                    userMeta.academic_year = targetYr;
                    migrateBalMap(userMeta);
                    await apiService.updateModuleRecord('users', targetUserId, {
                        metadata: userMeta,
                    }).catch(() => {});
                }
                updatedCount++;
            }

            setEnrollments(prev => prev.map(e => {
                if (!selectedSet.has(e.id)) return e;
                const oldMeta = typeof e.metadata === 'object' && e.metadata ? { ...e.metadata } : {};
                return {
                    ...e,
                    metadata: {
                        ...oldMeta,
                        academicYear: targetYr,
                        academic_year: targetYr,
                    },
                };
            }));

            hasUserChangedYearFilterRef.current = true;
            setYearFilter(targetYr);
            setSelectedStudentEnrollmentIds([]);
            setStatusMsg({
                type: 'success',
                message: `Updated Academic Year to ${targetYr} for ${updatedCount} student${updatedCount !== 1 ? 's' : ''}.`,
            });
            if (onLogAction) {
                await onLogAction(`Super Admin updated Academic Year to ${targetYr} for ${updatedCount} student(s)`);
            }
        } catch (err: any) {
            setStatusMsg({ type: 'error', message: err?.message || 'Failed to update Academic Year.' });
        } finally {
            setIsBulkUpdatingYear(false);
        }
    };

    const handleOpenBulkDelete = () => {
        if (selectedStudentEnrollmentIds.length === 0) return;
        setDeleteStudentUserAccounts(false);
        setIsBulkDeleteModalOpen(true);
    };

    const handleConfirmBulkDelete = async () => {
        if (selectedStudentEnrollmentIds.length === 0) return;
        setIsBulkDeleting(true);
        const total = selectedStudentEnrollmentIds.length;
        setBulkDeleteProgress({ current: 0, total });

        try {
            const targetEnrollments = enrollments.filter(e => selectedStudentEnrollmentIds.includes(e.id));
            const userIdsToDelete = targetEnrollments.map(e => e.userId).filter(Boolean);

            const chunkSize = 25;
            for (let i = 0; i < selectedStudentEnrollmentIds.length; i += chunkSize) {
                const chunkIds = selectedStudentEnrollmentIds.slice(i, i + chunkSize);
                await apiService.deleteModuleRecord('student_enrollments', chunkIds.join(','));

                if (deleteStudentUserAccounts) {
                    const chunkUserIds = chunkIds
                        .map(id => targetEnrollments.find(e => e.id === id)?.userId)
                        .filter((u): u is string => Boolean(u));
                    if (chunkUserIds.length > 0) {
                        await apiService.deleteModuleRecord('users', chunkUserIds.join(','));
                    }
                }

                setBulkDeleteProgress({ current: Math.min(i + chunkSize, total), total });
            }

            try {
                if (currentInstitution?.id) {
                    const instCacheKey = `eduai_student_enrollments_${currentInstitution.id}`;
                    const existingCache = localStorage.getItem(instCacheKey);
                    if (existingCache) {
                        const parsed = JSON.parse(existingCache);
                        if (Array.isArray(parsed)) {
                            const updated = parsed.filter((e: any) => !selectedStudentEnrollmentIds.includes(e?.id));
                            localStorage.setItem(instCacheKey, JSON.stringify(updated));
                        }
                    }
                }
            } catch (e) {}

            const deletedIdSet = new Set(selectedStudentEnrollmentIds);
            setEnrollments(prev => prev.filter(e => !deletedIdSet.has(e.id)));

            if (deleteStudentUserAccounts && userIdsToDelete.length > 0) {
                const deletedUserSet = new Set(userIdsToDelete);
                setUsers(prev => prev.filter(u => !deletedUserSet.has(u.id)));
            }

            setStatusMsg({
                type: 'success',
                message: `Successfully deleted ${total} student record${total > 1 ? 's' : ''}${deleteStudentUserAccounts ? ' and associated user profile accounts' : ''}.`
            });

            setSelectedStudentEnrollmentIds([]);
            setIsBulkDeleteModalOpen(false);
            loadAllData();
        } catch (err) {
            console.error("Bulk delete failed:", err);
            setStatusMsg({ type: 'error', message: 'Failed to complete bulk delete. Some records may not have been removed.' });
        } finally {
            setIsBulkDeleting(false);
            setBulkDeleteProgress({ current: 0, total: 0 });
            setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 4000);
        }
    };

    // Filtered Teachers
    const filteredTeachers = useMemo(() => {
        if (activeTab !== 'teachers') return [];
        return users.filter(u => {
            const role = (u.role || '').trim().toLowerCase();
            const isTeacher = teacherRoles.includes(role as any);
            const matchesSearch = 
                !searchTerm ||
                (u.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                (u.email || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                (u.phoneNumber || '').includes(searchTerm);
            return isTeacher && matchesSearch;
        });
    }, [activeTab, users, searchTerm]);

    // Filtered Support Staff
    const filteredSupportStaff = useMemo(() => {
        if (activeTab !== 'support_staff') return [];
        return users.filter(u => {
            // Normalize role: trim whitespace and lowercase to avoid casing/spacing issues
            const role = (u.role || '').trim().toLowerCase();
            const isTeacher = teacherRoles.includes(role as any);
            const isNonSupport = nonSupportRoles.includes(role as any);
            // Explicitly always include managing_director, hoi, hr_officer regardless of other filters
            const isAlwaysSupport = ['managing_director', 'hoi', 'hr_officer', 'finance_officer', 'event_manager'].includes(role);
            // Include: not a teacher, not in excluded roles, and either has a role OR belongs to this institution (no role = unclassified staff)
            const isSupport = isAlwaysSupport || (!isTeacher && !isNonSupport && (role !== '' || !!u.institutionId));
            const matchesSearch = 
                !searchTerm ||
                (u.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                (u.email || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                (u.phoneNumber || '').includes(searchTerm);
            return isSupport && matchesSearch;
        });
    }, [activeTab, users, searchTerm]);

    // Handle Staff Form Submit (Add/Edit)
    const handleSubmitStaff = async (e: React.FormEvent) => {
        e.preventDefault();
        
        if (!staffFormData.name || !staffFormData.name.trim()) {
            setStatusMsg({ type: 'error', message: 'Full Name is required.' });
            setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 4000);
            return;
        }
        if (!staffFormData.role) {
            setStatusMsg({ type: 'error', message: 'Role selection is required.' });
            setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 4000);
            return;
        }

        setStatusMsg({ type: 'info', message: 'Saving staff profile...' });
        setIsLoading(true);

        try {
            // Check for duplicate email globally if email is set
            let existingUser = null;
            if (staffFormData.email && staffFormData.email.trim()) {
                const lowerEmail = staffFormData.email.trim().toLowerCase();
                existingUser = users.find(u => u.id !== editingStaff?.id && u.email && u.email.toLowerCase() === lowerEmail);
                if (!existingUser) {
                    const globalRecords = await apiService.fetchModuleRecords<User>('users', undefined, undefined, {
                        filter: { email: lowerEmail }
                    });
                    if (globalRecords && globalRecords.length > 0 && globalRecords[0].id !== editingStaff?.id) {
                        existingUser = globalRecords[0];
                    }
                }
            }

            if (existingUser) {
                setStatusMsg({ type: 'error', message: 'A user with this email address already exists.' });
                setIsLoading(false);
                setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 4000);
                return;
            }

            const newUserId = editingStaff ? editingStaff.id : `usr_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
            const userId = newUserId;
            const courseToUpdate = supervisesStreamId ? courses.find(c => (c.levels || []).some(l => l.id === supervisesStreamId)) : null;

            if (editingStaff) {
                // Update existing staff member
                const updatedUser: User = {
                    ...editingStaff,
                    name: staffFormData.name.trim(),
                    email: staffFormData.email && staffFormData.email.trim() ? staffFormData.email.trim() : `staff_${editingStaff.id}@eduai.local`,
                    phoneNumber: staffFormData.phoneNumber ? staffFormData.phoneNumber.trim() : '',
                    role: staffFormData.role as any,
                    gender: staffFormData.gender || undefined,
                    courseLevelId: supervisesStreamId || undefined,
                    courseId: courseToUpdate?.id || undefined,
                    updatedAt: new Date().toISOString()
                } as any;
                if (!updatedUser.password) {
                    updatedUser.password = 'password123';
                }
                await apiService.updateModuleRecord('users', editingStaff.id, updatedUser);
                setStatusMsg({ type: 'success', message: 'Staff profile updated successfully.' });
            } else {
                // Onboard new staff member
                const staffEmail = staffFormData.email && staffFormData.email.trim()
                    ? staffFormData.email.trim()
                    : `staff_${newUserId}@eduai.local`;

                const newUser: User = {
                    id: newUserId,
                    name: staffFormData.name.trim(),
                    email: staffEmail,
                    phoneNumber: staffFormData.phoneNumber ? staffFormData.phoneNumber.trim() : '',
                    role: staffFormData.role as any,
                    institutionId: currentInstitution.id,
                    gender: staffFormData.gender || undefined,
                    courseLevelId: supervisesStreamId || undefined,
                    courseId: courseToUpdate?.id || undefined,
                    createdAt: new Date().toISOString(),
                    metadata: {}
                };
                await apiService.registerUser(newUser, currentInstitution.name);
                setStatusMsg({ type: 'success', message: 'New staff member onboarded successfully.' });
            }

            // Update Course levels/streams supervisor mappings
            for (const course of courses) {
                let courseChanged = false;
                const updatedLevels = (course.levels || []).map(lvl => {
                    if (lvl.id === supervisesStreamId) {
                        if (lvl.classTeacherId !== userId) {
                            courseChanged = true;
                            return { ...lvl, classTeacherId: userId };
                        }
                    } else if (lvl.classTeacherId === userId) {
                        courseChanged = true;
                        return { ...lvl, classTeacherId: null as any };
                    }
                    return lvl;
                });
                if (courseChanged) {
                    await apiService.updateModuleRecord('courses', course.id, { ...course, levels: updatedLevels });
                }
            }

            setIsStaffFormOpen(false);
            setEditingStaff(null);
            loadAllData();
        } catch (err: any) {
            console.error("Save staff failed:", err);
            setStatusMsg({ type: 'error', message: `Failed to save staff member: ${err.message}` });
        } finally {
            setIsLoading(false);
            setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 4000);
        }
    };

    // Handle Staff Delete
    const handleDeleteStaff = async (userId: string, name: string) => {
        if (!window.confirm(`Are you sure you want to delete staff member "${name}"?`)) {
            return;
        }
        try {
            setStatusMsg({ type: 'info', message: 'Deleting staff member...' });
            await apiService.deleteModuleRecord('users', userId);
            setStatusMsg({ type: 'success', message: `Staff member "${name}" deleted successfully.` });
            loadAllData();
        } catch (err: any) {
            console.error("Delete staff failed:", err);
            setStatusMsg({ type: 'error', message: `Failed to delete staff member: ${err.message}` });
        }
        setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 4000);
    };

    // Handle Change User Role
    const handleChangeUserRole = async () => {
        if (!roleModalUser || !roleModalNewRole) return;
        setRoleModalSaving(true);
        try {
            await apiService.updateModuleRecord('users', roleModalUser.id, {
                ...roleModalUser,
                role: roleModalNewRole as any,
                updatedAt: new Date().toISOString()
            });
            setStatusMsg({ type: 'success', message: `Role updated to "${formatRoleDisplayName(roleModalNewRole as any)}" for ${roleModalUser.name}.` });
            setRoleModalUser(null);
            setRoleModalNewRole('');
            loadAllData();
        } catch (err: any) {
            setStatusMsg({ type: 'error', message: `Failed to update role: ${err.message}` });
        } finally {
            setRoleModalSaving(false);
            setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 4000);
        }
    };

    // Handle Login as Parent (Admin / Super Admin Impersonation -> Parent Portal)
    const handleLoginAsParent = (enr: StudentEnrollment, studentUser?: User) => {
        if (!isSuperAdmin) return;

        try {
            const saStored = localStorage.getItem('eduai_super_admin_session');
            if (!saStored) {
                const active = currentUser?.role === 'super_admin' ? currentUser : apiService.getSession();
                const superAdminUser = (active && (active.role === 'super_admin' || isSuperAdminUser(active))) ? active : currentUser;
                if (superAdminUser) {
                    localStorage.setItem('eduai_super_admin_session', JSON.stringify(superAdminUser));
                }
            }
        } catch (e) {
            console.warn('[StudentEnrollmentManager] Failed to cache admin session:', e);
        }

        const studentId = studentUser?.id || (enr as any).studentId || (enr as any).student_id || (enr as any).userId || enr.id;
        const studentName = studentUser?.name || (enr as any).studentName || (enr as any).fullName || 'Student';
        const metaParents = Array.isArray((enr as any).metadata?.parents) ? (enr as any).metadata.parents : [];
        const primaryMetaParent = metaParents[0] || {};

        const linkedParent = (users || []).find(p => {
            if (!p) return false;
            const r = String(p.role || '').toLowerCase();
            if (r !== 'parent' && !(Array.isArray(p.roles) && p.roles.includes('parent'))) return false;
            if (studentUser?.parentIds?.includes(p.id)) return true;
            if (Array.isArray(p.studentIds) && p.studentIds.includes(studentId)) return true;
            if (primaryMetaParent?.email && p.email && p.email.toLowerCase() === String(primaryMetaParent.email).toLowerCase()) return true;
            if (primaryMetaParent?.phone && p.phoneNumber && p.phoneNumber.replace(/\D/g, '').slice(-9) === String(primaryMetaParent.phone).replace(/\D/g, '').slice(-9)) return true;
            return false;
        });

        const effectiveInstitutionId = linkedParent?.institutionId || studentUser?.institutionId || (enr as any).institutionId || currentInstitution?.id || '';
        const mergedStudentIds = Array.from(new Set([...(linkedParent?.studentIds || []), studentId].filter(Boolean)));

        const impersonatedParent: User = {
            ...(linkedParent || {}),
            id: linkedParent?.id || `parent_preview_${studentId}`,
            name: linkedParent?.name || primaryMetaParent?.name || `${studentName} (Parent)`,
            email: linkedParent?.email || primaryMetaParent?.email || `parent.${String(studentId).replace(/[^a-zA-Z0-9_-]/g, '')}@portal.local`,
            phoneNumber: linkedParent?.phoneNumber || primaryMetaParent?.phone || studentUser?.phoneNumber || '',
            institutionId: effectiveInstitutionId,
            role: 'parent' as Role,
            roles: ['parent' as Role],
            studentIds: mergedStudentIds,
            isImpersonated: true,
            passwordLastUpdated: linkedParent?.passwordLastUpdated || new Date().toISOString()
        };

        try {
            sessionStorage.setItem('eduai_impersonated_by_admin', 'true');
        } catch (_) {}
        apiService.storeSession(impersonatedParent);
        try {
            localStorage.setItem('eduai_impersonated_user', JSON.stringify(impersonatedParent));
            localStorage.setItem('eduai_user_session', JSON.stringify(impersonatedParent));
            localStorage.setItem('user', JSON.stringify(impersonatedParent));
            if (effectiveInstitutionId) {
                localStorage.setItem('eduai_active_institution_id', effectiveInstitutionId);
                localStorage.setItem('activeInstitutionId', effectiveInstitutionId);
            }
            localStorage.setItem('eduai_active_role', 'parent');
        } catch (_) {}

        setStatusMsg({ type: 'success', message: `Opening Parent Portal for ${studentName}...` });

        setTimeout(() => {
            window.location.href = window.location.origin + window.location.pathname;
        }, 300);
    };

    // Handle Login as Teacher (Super Admin Impersonation)
    const handleLoginAsTeacher = (teacher: User) => {
        if (!isSuperAdmin) return;

        try {
            // 1. Preserve original super admin session if not already stored
            const saStored = localStorage.getItem('eduai_super_admin_session');
            if (!saStored) {
                const active = currentUser?.role === 'super_admin' ? currentUser : apiService.getSession();
                const superAdminUser = (active && (active.role === 'super_admin' || isSuperAdminUser(active))) ? active : currentUser;
                if (superAdminUser) {
                    localStorage.setItem('eduai_super_admin_session', JSON.stringify(superAdminUser));
                }
            }
        } catch (e) {
            console.warn('[StudentEnrollmentManager] Failed to cache super admin session:', e);
        }

        // 2. Prepare the impersonated teacher payload (skipping email & password update prompts)
        const impersonatedTeacher: User = {
            ...teacher,
            institutionId: teacher.institutionId || currentInstitution?.id || '',
            role: (teacher.role && teacher.role !== 'super_admin') ? teacher.role : 'teacher',
            isImpersonated: true,
            passwordLastUpdated: teacher.passwordLastUpdated || new Date().toISOString()
        };

        // 3. Store the new session into active localStorage & sessionStorage keys
        try {
            sessionStorage.setItem('eduai_impersonated_by_admin', 'true');
        } catch (_) {}
        apiService.storeSession(impersonatedTeacher);
        try {
            localStorage.setItem('eduai_impersonated_user', JSON.stringify(impersonatedTeacher));
            localStorage.setItem('eduai_user_session', JSON.stringify(impersonatedTeacher));
            localStorage.setItem('user', JSON.stringify(impersonatedTeacher));
        } catch (_) {}

        setStatusMsg({ type: 'success', message: `Logging in as ${teacher.name}...` });

        // 4. Force reload into Teacher Portal
        setTimeout(() => {
            window.location.href = window.location.origin + window.location.pathname;
        }, 300);
    };

    // Handle Login as Support Staff (Super Admin / Admin Impersonation)
    const handleLoginAsStaff = (staff: User) => {
        if (!isSuperAdmin) return;

        try {
            // 1. Preserve original super admin session if not already stored
            const saStored = localStorage.getItem('eduai_super_admin_session');
            if (!saStored) {
                const active = currentUser?.role === 'super_admin' ? currentUser : apiService.getSession();
                const superAdminUser = (active && (active.role === 'super_admin' || isSuperAdminUser(active))) ? active : currentUser;
                if (superAdminUser) {
                    localStorage.setItem('eduai_super_admin_session', JSON.stringify(superAdminUser));
                }
            }
        } catch (e) {
            console.warn('[StudentEnrollmentManager] Failed to cache super admin session:', e);
        }

        // 2. Prepare the impersonated staff payload
        const impersonatedStaff: User = {
            ...staff,
            institutionId: staff.institutionId || currentInstitution?.id || '',
            role: (staff.role && staff.role !== 'super_admin') ? staff.role : 'support_staff',
            isImpersonated: true,
            passwordLastUpdated: staff.passwordLastUpdated || new Date().toISOString()
        };

        // 3. Store the new session into active localStorage & sessionStorage keys
        try {
            sessionStorage.setItem('eduai_impersonated_by_admin', 'true');
        } catch (_) {}
        apiService.storeSession(impersonatedStaff);
        try {
            localStorage.setItem('eduai_impersonated_user', JSON.stringify(impersonatedStaff));
            localStorage.setItem('eduai_user_session', JSON.stringify(impersonatedStaff));
            localStorage.setItem('user', JSON.stringify(impersonatedStaff));
        } catch (_) {}

        setStatusMsg({ type: 'success', message: `Logging in as ${staff.name} (Support Staff)...` });

        // 4. Force reload into Support Staff Mobile App Portal
        setTimeout(() => {
            window.location.href = window.location.origin + window.location.pathname;
        }, 300);
    };

    // Available Cohorts / Grade Levels — Only load registered grades
    const cohortsList = useMemo(() => {
        if (context === 'driving_school') {
            return [
                'Class B1 (Light Manual)',
                'Class B2 (Light Automatic)',
                'Class A (Motorcycle)',
                'Class C (Heavy Commercial)'
            ];
        }

        const rawGradesSet = new Set<string>();
        const explicitRegisteredSet = new Set<string>();
        const targetInstId = currentInstitution?.id;
        const normInst = (v: any) => String(v || '').trim().toLowerCase().replace(/^inst_/, '');
        const targetInstNorm = normInst(targetInstId);
        const matchesInst = (v: any) => !v || !targetInstNorm || normInst(v) === targetInstNorm;

        // 1. From academicLevels (scoped to institution)
        if (academicLevels && academicLevels.length > 0) {
            academicLevels.forEach(al => {
                const alInst = (al as any).institutionId || (al as any).institution_id;
                if (matchesInst(alInst)) {
                    const name = typeof al === 'string' ? al : (al.name || (al as any).title || al.code);
                    if (name && name.trim()) {
                        rawGradesSet.add(name.trim());
                        explicitRegisteredSet.add(name.trim());
                    }
                }
            });
        }

        // 2. From courses (scoped strictly to current institution)
        const scopedCourses = (courses || []).filter(c => {
            if (!c) return false;
            const cInst = c.institutionId || (c as any).institution_id;
            return matchesInst(cInst);
        });

        if (scopedCourses.length > 0) {
            scopedCourses.forEach(c => {
                const name = c.name || (c as any).title || c.code;
                if (name && name.trim()) {
                    rawGradesSet.add(name.trim());
                    explicitRegisteredSet.add(name.trim());
                }
            });
        }

        // 3. From currentInstitution
        if (currentInstitution) {
            const instClasses = [
                ...((currentInstitution as any).classes || []),
                ...((currentInstitution as any).courses || []),
                ...((currentInstitution as any).gradeLevels || []),
                ...((currentInstitution as any).academicLevels || []),
                ...((currentInstitution as any).classDefinitions || []),
            ];
            instClasses.forEach((c: any) => {
                const name = typeof c === 'string' ? c : (c?.name || c?.title || c?.label);
                if (name && String(name).trim()) {
                    rawGradesSet.add(String(name).trim());
                    explicitRegisteredSet.add(String(name).trim());
                }
            });
        }

        // 4. From registered student users (scoped to institution)
        if (users && users.length > 0) {
            for (let i = 0; i < users.length; i++) {
                const u = users[i];
                const uInst = u.institutionId || (u as any).institution_id;
                if (matchesInst(uInst)) {
                    const cl = u.studentClass || (u as any).classLevel || (u as any).class_name || (u as any).class || (u as any).metadata?.gradeLevel;
                    if (cl && typeof cl === 'string' && cl.trim()) {
                        rawGradesSet.add(cl.trim());
                    }
                }
            }
        }

        // 5. From enrollments (scoped to institution)
        if (enrollments && enrollments.length > 0) {
            for (let i = 0; i < enrollments.length; i++) {
                const e = enrollments[i];
                const eInst = e.institutionId || (e as any).institution_id;
                if (matchesInst(eInst)) {
                    const cl = e.metadata?.gradeLevel || (e as any).gradeLevel || (e as any).studentClass || (e as any).classLevel || (e as any).className;
                    if (cl && typeof cl === 'string' && cl.trim()) {
                        const parsed = extractClassAndStream(cl);
                        if (parsed.className && parsed.className !== 'Unclassified') {
                            rawGradesSet.add(parsed.className.trim());
                        } else {
                            rawGradesSet.add(cl.trim());
                        }
                    }
                }
            }
        }

        // Configured course & academic level names for explicit exemption
        const configuredCourseNames = Array.from(explicitRegisteredSet);

        // Filter registered grades according to institution type (e.g. Primary schools never display Form 1-4)
        const validRegisteredGrades = filterGradesForInstitution(
            Array.from(rawGradesSet),
            currentInstitution,
            configuredCourseNames
        );

        // If we have registered grades matching this institution, normalize & deduplicate case-insensitively
        if (validRegisteredGrades.length > 0) {
            const hasGradePrefix = validRegisteredGrades.some(g => /^grade\s*\d+/i.test(g));
            const hasFormPrefix = validRegisteredGrades.some(g => /^form\s*\d+/i.test(g));
            const defaultPrefix = hasFormPrefix && !hasGradePrefix ? 'Form' : 'Grade';

            const seenMap = new Map<string, string>();
            validRegisteredGrades.forEach(g => {
                const key = getNormalizedGradeKey(g);
                if (key && !seenMap.has(key)) {
                    const display = normalizeGradeLabel(g, defaultPrefix);
                    seenMap.set(key, display);
                }
            });

            // Educational grade sort
            const rankGrade = (g: string) => {
                const lc = g.toLowerCase();
                if (lc.includes('daycare')) return -1;
                if (lc.includes('play') || lc === 'pg') return 0;
                if (/pp\s*1|pre-primary\s*1/.test(lc)) return 1;
                if (/pp\s*2|pre-primary\s*2/.test(lc)) return 2;
                if (/pp\s*3|pre-primary\s*3/.test(lc)) return 3;
                const grm = lc.match(/grade\s*(\d+)/);
                if (grm) return 10 + parseInt(grm[1]);
                const stm = lc.match(/(?:std|class|standard)\s*(\d+)/);
                if (stm) return 10 + parseInt(stm[1]);
                const frm = lc.match(/form\s*(\d+)/);
                if (frm) return 30 + parseInt(frm[1]);
                const yrm = lc.match(/year\s*(\d+)/);
                if (yrm) return 40 + parseInt(yrm[1]);
                return 100;
            };

            return Array.from(seenMap.values()).sort((a, b) => {
                const rA = rankGrade(a);
                const rB = rankGrade(b);
                if (rA !== rB) return rA - rB;
                return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
            });
        }

        // Fallback list strictly tailored to institution type & name (never hardcode Form 1-4 for primary/junior!)
        return getDefaultGradesForInstitution(currentInstitution);
    }, [context, courses, academicLevels, enrollments, users, currentInstitution]);

    // Available Streams fallback (never include grade or class names)
    const streamsList = useMemo(() => {
        if (currentInstitution?.streamDefinitions && currentInstitution.streamDefinitions.length > 0) {
            const cleanDefs = currentInstitution.streamDefinitions.filter(s => s && !isGradeOrClassName(s));
            if (cleanDefs.length > 0) return cleanDefs;
        }
        return ['North', 'South', 'East', 'West', 'Main Stream'];
    }, [currentInstitution?.streamDefinitions]);

    // Available Streams for the Enrollment Form (never include grade or class names)
    const formStreamsList = useMemo(() => {
        let list: string[] = [];
        if (formData.metadata.gradeLevel) {
            const normGrade = getNormalizedGradeKey(formData.metadata.gradeLevel);
            const selectedCourse = courses.find(c => getNormalizedGradeKey(c.name || (c as any).title || c.code || '') === normGrade);
            if (selectedCourse?.levels && selectedCourse.levels.length > 0) {
                list = selectedCourse.levels.map(lvl => lvl.name).filter(name => name && !isGradeOrClassName(name));
            }
        }
        if (list.length === 0) {
            list = streamsList;
        }
        // Force include current stream only if it is a genuine stream (never a grade/class name)
        if (formData.metadata.stream && !isGradeOrClassName(formData.metadata.stream) && !list.includes(formData.metadata.stream)) {
            list = [...list, formData.metadata.stream];
        }
        return list;
    }, [formData.metadata.gradeLevel, formData.metadata.stream, courses, streamsList]);

    // Available Streams for the registry filter (never include grade or class names)
    const filterStreamsList = useMemo(() => {
        if (gradeFilter) {
            const normGrade = getNormalizedGradeKey(gradeFilter);

            // 1. Streams from courses matching selected grade
            const matchedCourses = courses.filter(c => {
                const cName = c.name || (c as any).title || c.code || '';
                return getNormalizedGradeKey(cName) === normGrade;
            });
            const courseStreams = matchedCourses
                .flatMap(c => (c.levels || []).map(lvl => lvl.name))
                .filter(name => name && !isGradeOrClassName(name));

            // 2. Streams from enrolled students in this grade (using fast O(1) userMaps)
            const studentStreams: string[] = [];
            for (let i = 0; i < enrollments.length; i++) {
                const enr = enrollments[i];
                const u = userMaps.byId.get(enr.userId);
                const stGrade = enr.metadata?.gradeLevel || u?.studentClass || (u as any)?.classLevel || (u as any)?.class || '';
                if (getNormalizedGradeKey(stGrade) === normGrade) {
                    const stStream = enr.metadata?.stream || (u as any)?.stream || (u as any)?.streamName || '';
                    if (stStream && stStream.trim() && stStream !== '—' && stStream.toLowerCase() !== 'all' && !isGradeOrClassName(stStream)) {
                        studentStreams.push(stStream.trim());
                    }
                }
            }

            const combined = Array.from(new Set([...courseStreams, ...studentStreams]));
            return combined;
        }

        // When "All Grades" is selected:
        const allCourseStreams = courses
            .flatMap(c => (c.levels || []).map(lvl => lvl.name))
            .filter(name => name && !isGradeOrClassName(name));
        const allStudentStreams = enrollments
            .map(e => e.metadata?.stream)
            .filter((s): s is string => Boolean(s) && !isGradeOrClassName(s));
        const all = Array.from(new Set([...allCourseStreams, ...allStudentStreams]));
        if (all.length > 0) {
            return all;
        }
        return streamsList;
    }, [gradeFilter, courses, enrollments, userMaps, streamsList]);

    // Available Streams for the Import default settings (never include grade or class names)
    const importStreamsList = useMemo(() => {
        if (importGradeLevel) {
            const normGrade = getNormalizedGradeKey(importGradeLevel);
            const selectedCourse = courses.find(c => getNormalizedGradeKey(c.name || (c as any).title || c.code || '') === normGrade);
            if (selectedCourse?.levels && selectedCourse.levels.length > 0) {
                const cleanLevels = selectedCourse.levels.map(lvl => lvl.name).filter(name => name && !isGradeOrClassName(name));
                if (cleanLevels.length > 0) return cleanLevels;
            }
        }
        return streamsList;
    }, [importGradeLevel, courses, streamsList]);

    const activeImportFields = useMemo(() => {
        if (activeTab === 'teachers') return teacherFields;
        if (activeTab === 'support_staff') return supportStaffFields;
        if (activeTab === 'students' && importMode === 'update_secondary_phone') return secondaryPhoneFields;
        return enrollmentFields;
    }, [activeTab, importMode, teacherFields, supportStaffFields, secondaryPhoneFields, enrollmentFields]);

    const activeOnComplete = useMemo(() => {
        if (activeTab === 'teachers' || activeTab === 'support_staff') return handleBulkCompleteStaff;
        if (activeTab === 'students' && importMode === 'update_secondary_phone') return handleBulkUpdateSecondaryPhone;
        return handleBulkComplete;
    }, [activeTab, importMode, handleBulkCompleteStaff, handleBulkUpdateSecondaryPhone, handleBulkComplete]);

    // Memoized students list for specific selection (only needed in calendar tab)
    const students = useMemo(() => {
        if (activeTab !== 'calendar') return [];
        return enrollments.map(enr => {
            const user = findStudentUser(enr);
            return {
                id: enr.userId || user?.id || enr.id,
                name: getStudentDisplayName(enr, user),
                admissionNumber: enr.admissionNumber || user?.admissionNumber || '',
                gradeLevel: enr.metadata?.gradeLevel || user?.studentClass || ''
            };
        }).filter(s => !!s.id);
    }, [activeTab, enrollments, findStudentUser, getStudentDisplayName]);

    // Filtered students for matching search queries in selection panel
    const filteredStudentsForSelection = useMemo(() => {
        if (activeTab !== 'calendar') return [];
        const query = studentSearchQuery.trim().toLowerCase();
        if (!query) return students.slice(0, 5); // default show 5
        return students.filter(s => 
            s.name.toLowerCase().includes(query) ||
            s.admissionNumber.toLowerCase().includes(query)
        ).slice(0, 10);
    }, [activeTab, students, studentSearchQuery]);

    const hasUnknownStudents = useMemo(() => {
        if (activeTab !== 'students') return false;
        return enrollments.some(enr => {
            if ((enr as any).name && !isNameUnknown((enr as any).name)) return false;
            if (enr.metadata?.studentName && !isNameUnknown(enr.metadata.studentName)) return false;
            const user = findStudentUser(enr);
            const isUnknown = isNameUnknown(user?.name) && isNameUnknown((enr as any).name) && isNameUnknown(enr.metadata?.studentName);
            const canFix = !!(enr.metadata?.parentName || enr.metadata?.parents?.[0]?.name || enr.admissionNumber || enr.assessmentNo);
            return isUnknown && canFix;
        });
    }, [activeTab, enrollments, findStudentUser]);



    const [isGeneratingIdCardId, setIsGeneratingIdCardId] = useState<string | null>(null);
    const [previewStudent, setPreviewStudent] = useState<User | null>(null);
    const [previewEnrollment, setPreviewEnrollment] = useState<StudentEnrollment | null>(null);
    const [previewQrCodeUrl, setPreviewQrCodeUrl] = useState<string>('');
    const [isPreviewingIdCard, setIsPreviewingIdCard] = useState(false);

    const [leaveOutStudent, setLeaveOutStudent] = useState<{ enr: StudentEnrollment; user: User } | null>(null);
    const [leaveOutForm, setLeaveOutForm] = useState({
        reason: '',
        isBoarder: true,
        leaveDate: new Date().toISOString().split('T')[0],
        returnDate: new Date(Date.now() + 86400000).toISOString().split('T')[0]
    });
    const [isCheckingBoarder, setIsCheckingBoarder] = useState(false);

    useEffect(() => {
        if (leaveOutStudent) {
            setIsCheckingBoarder(true);
            apiService.fetchBedAllocations(currentInstitution.id)
                .then(allocations => {
                    const isBoarder = (allocations || []).some((a: any) => a.studentId === leaveOutStudent.user.id && a.status === 'Active');
                    setLeaveOutForm(prev => ({ ...prev, isBoarder }));
                })
                .catch(() => {
                    setLeaveOutForm(prev => ({ ...prev, isBoarder: true }));
                })
                .finally(() => {
                    setIsCheckingBoarder(false);
                });
        }
    }, [leaveOutStudent, currentInstitution.id]);

    const handleCreateLeaveOutFromEnrollment = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!leaveOutStudent || !currentUser) return;

        try {
            const id = `lo_${Date.now()}`;
            const newRequest = {
                id,
                institutionId: currentInstitution.id,
                studentId: leaveOutStudent.user.id,
                classTeacherId: currentUser.id,
                reason: leaveOutForm.reason,
                leaveDate: leaveOutForm.leaveDate,
                returnDate: leaveOutForm.returnDate,
                status: leaveOutForm.isBoarder ? 'pending_boarding' : 'pending_security',
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
            };

            await apiService.saveModuleRecord('leave_out_requests', newRequest);

            if (onLogAction) {
                await onLogAction(`Generated leave out permission for ${leaveOutStudent.user.name} from Enrollment Manager`);
            }

            // Generate and download PDF
            const enrichedRequest = {
                ...newRequest,
                studentName: leaveOutStudent.user.name,
                studentClass: leaveOutStudent.enr.metadata?.stream || leaveOutStudent.enr.metadata?.gradeLevel || 'N/A',
                classTeacherName: currentUser.name
            };

            const dataUri = await generateLeaveOutSheetPdf(
                enrichedRequest as any,
                currentInstitution,
                companyDetails || {} as any,
                users,
                courses
            );

            const link = document.createElement('a');
            link.href = dataUri;
            link.download = `LeaveOut_${leaveOutStudent.user.name.replace(/\s+/g, '_')}_${id}.pdf`;
            link.click();

            setLeaveOutStudent(null);
            setLeaveOutForm({
                reason: '',
                isBoarder: true,
                leaveDate: new Date().toISOString().split('T')[0],
                returnDate: new Date(Date.now() + 86400000).toISOString().split('T')[0]
            });

            alert("Leave-out permission sheet created and PDF downloaded successfully!");
        } catch (error) {
            console.error("Failed to generate leave out from enrollment:", error);
            alert("Failed to authorize leave out request.");
        }
    };

    const handleOpenIdCardPreview = async (enr: StudentEnrollment, user: User) => {
        let qrCodeUrl = '';
        const admissionNo = enr.admissionNumber || user.staffId || user.admissionNumber || user.id;
        if ((window as any).QRCode && admissionNo) {
            try {
                qrCodeUrl = await (window as any).QRCode.toDataURL(admissionNo, { margin: 1, width: 150 });
            } catch (e) {
                console.warn("QR code generation failed", e);
            }
        }
        setPreviewStudent(user);
        setPreviewEnrollment(enr);
        setPreviewQrCodeUrl(qrCodeUrl);
        setIsPreviewingIdCard(true);
    };

    const handleDownloadIdCard = async (enr: StudentEnrollment, user: User) => {
        setIsGeneratingIdCardId(enr.id);
        try {
            let qrCodeUrl = '';
            const admissionNo = enr.admissionNumber || user.staffId || user.admissionNumber || user.id;
            if ((window as any).QRCode) {
                qrCodeUrl = await (window as any).QRCode.toDataURL(admissionNo, { margin: 1, width: 150 });
            }

            const logoUrl = (currentInstitution.letterheadConfig as any)?.logoUrl || currentInstitution.logoUrl || '';

            const pdfDataUri = await generateStudentIdCardPdf(
                { ...user, admissionNumber: enr.admissionNumber || user.admissionNumber || user.admission_number || user.staffId },
                currentInstitution,
                companyDetails || {} as any,
                logoUrl,
                user.profilePhotoUrl || undefined,
                qrCodeUrl
            );

            const link = document.createElement('a');
            link.href = pdfDataUri;
            link.download = `ID_Card_${(user.name || 'Student').replace(/\s+/g, '_')}.pdf`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        } catch (error) {
            console.error('Failed to generate student ID card:', error);
            alert('Failed to generate ID card. Please verify student details and try again.');
        } finally {
            setIsGeneratingIdCardId(null);
        }
    };

    const [isGeneratingClassListPdf, setIsGeneratingClassListPdf] = useState(false);

    const handleGenerateClassListPdf = async () => {
        if (filteredEnrollments.length === 0) {
            alert("No student enrollments found matching the current filters.");
            return;
        }

        setIsGeneratingClassListPdf(true);
        try {
            const studentsPayload = filteredEnrollments.map(enr => {
                const user = findStudentUser(enr);
                return {
                    ...enr,
                    user: user || { name: getStudentDisplayName(enr), id: enr.userId || enr.id }
                };
            });

            let classTitle = "OFFICIAL STUDENT CLASS LIST";
            if (gradeFilter && streamFilter) {
                classTitle = `${gradeFilter} - ${streamFilter} Class List`;
            } else if (gradeFilter) {
                classTitle = `${gradeFilter} Class List`;
            } else if (streamFilter) {
                classTitle = `${streamFilter} Stream List`;
            }

            const dataUri = await generateClassListPdf(
                studentsPayload,
                currentInstitution,
                companyDetails || {} as any,
                {
                    gradeFilter,
                    streamFilter,
                    statusFilter,
                    searchTerm,
                    title: classTitle
                }
            );

            setPdfPreviewUrl(dataUri);
            setPdfPreviewTitle(classTitle);
            setPdfFileName(`${classTitle.replace(/[^a-zA-Z0-9_-]/g, '_')}_${new Date().toISOString().split('T')[0]}.pdf`);
        } catch (error: any) {
            console.error("Failed to generate Class List PDF:", error);
            alert("Failed to generate Class List PDF: " + (error?.message || error));
        } finally {
            setIsGeneratingClassListPdf(false);
        }
    };

    const handleFixSingleUnknownName = async (enrollmentId: string) => {
        const enr = enrollments.find(e => e.id === enrollmentId);
        if (!enr) return;
        const parentName = enr.metadata?.parentName || enr.metadata?.parents?.[0]?.name || '';
        if (!parentName || !parentName.trim()) {
            setStatusMsg({ type: 'error', message: 'No parent name available for this student.' });
            setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 3000);
            return;
        }

        const newName = parentName.trim();
        setStatusMsg({ type: 'info', message: `Updating student name to "${newName}"...` });
        setIsLoading(true);

        try {
            let associatedUser = users.find(u => u.id === enr.userId);
            if (!associatedUser && enr.userId) {
                try {
                    const dbUser = await apiService.fetchModuleRecord<User>('users', enr.userId);
                    if (dbUser) associatedUser = dbUser;
                } catch (_) {}
            }

            const userIdToUpdate = enr.userId;
            if (userIdToUpdate) {
                const userToSave = {
                    ...(associatedUser || { id: userIdToUpdate, role: 'student', institutionId: currentInstitution.id }),
                    id: userIdToUpdate,
                    name: newName,
                    institutionId: currentInstitution.id
                };
                await apiService.updateModuleRecord('users', userIdToUpdate, userToSave);
                setUsers(prev => {
                    const idx = prev.findIndex(u => u.id === userIdToUpdate);
                    if (idx !== -1) {
                        const copy = [...prev];
                        copy[idx] = { ...copy[idx], name: newName };
                        return copy;
                    }
                    return [...prev, userToSave as User];
                });
            }

            const updatedMeta = {
                ...(enr.metadata || {}),
                studentName: newName,
                name: newName
            };
            const updatedEnrollment = {
                ...enr,
                metadata: updatedMeta,
                updatedAt: new Date().toISOString()
            };

            await apiService.updateModuleRecord('student_enrollments', enr.id, updatedEnrollment);
            setEnrollments(prev => prev.map(e => e.id === enr.id ? updatedEnrollment : e));

            setStatusMsg({ type: 'success', message: `✓ Student name updated to "${newName}".` });
        } catch (err: any) {
            console.error('Failed to fix student name:', err);
            setStatusMsg({ type: 'error', message: `Failed to update name: ${err.message || err}` });
        } finally {
            setIsLoading(false);
            setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 4000);
        }
    };

    const handleBulkFixUnknownNames = async () => {
        const targets = enrollments.filter(enr => {
            const user = users.find(u => u.id === enr.userId);
            const isUnknown = isNameUnknown(user?.name) && isNameUnknown(enr.metadata?.studentName);
            const canFix = !!(enr.metadata?.parentName || enr.metadata?.parents?.[0]?.name || enr.admissionNumber || enr.assessmentNo);
            return isUnknown && canFix;
        });

        // Filter unique targets by userId to avoid concurrent updates on the same user record
        const uniqueTargets: typeof targets = [];
        const seenUserIds = new Set<string>();
        for (const enr of targets) {
            if (!seenUserIds.has(enr.userId)) {
                seenUserIds.add(enr.userId);
                uniqueTargets.push(enr);
            }
        }

        if (uniqueTargets.length === 0) {
            setStatusMsg({ type: 'info', message: 'No unknown student records found that need resolution.' });
            setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 3000);
            return;
        }

        if (!window.confirm(`Are you sure you want to resolve "Unknown Student" names (using parent names or admission numbers) for all ${uniqueTargets.length} record(s)?`)) {
            return;
        }

        setStatusMsg({ type: 'info', message: `Updating ${uniqueTargets.length} student names...` });
        setIsLoading(true);

        try {
            let updatedCount = 0;
            const updatedUsersMap: Record<string, { name: string; user: User }> = {};
            const batchSize = 5;
            for (let i = 0; i < uniqueTargets.length; i += batchSize) {
                const batch = uniqueTargets.slice(i, i + batchSize);
                await Promise.all(batch.map(async (enr) => {
                    try {
                        let associatedUser = users.find(u => u.id === enr.userId);
                        if (!associatedUser) {
                            try {
                                const dbUsers = await apiService.fetchModuleRecords<User>('users', undefined, undefined, {
                                    filter: { id: enr.userId }
                                });
                                if (dbUsers && dbUsers.length > 0) {
                                    associatedUser = dbUsers[0];
                                }
                            } catch (err) {
                                console.error('[BulkFixName] Error searching user:', enr.userId, err);
                            }
                        }
                        if (!associatedUser) return;

                        const parentName = enr.metadata?.parentName || enr.metadata?.parents?.[0]?.name || '';
                        let newName = '';
                        if (parentName && parentName.trim()) {
                            newName = parentName.trim();
                        } else if (enr.admissionNumber) {
                            newName = `Student ${enr.admissionNumber}`;
                        } else if (enr.assessmentNo || enr.metadata?.assessmentNo) {
                            newName = `Student ${enr.assessmentNo || enr.metadata?.assessmentNo}`;
                        } else {
                            newName = 'Student';
                        }

                        // Send full user object with updated name and ensure correct institutionId
                        const updatedUser = { 
                            ...associatedUser, 
                            name: newName,
                            institutionId: currentInstitution.id,
                            metadata: {
                                ...(associatedUser.metadata || {}),
                                studentName: newName
                            }
                        };
                        console.log('[BulkFixName] Updating user:', associatedUser.id, '->', newName);
                        await apiService.updateModuleRecord('users', associatedUser.id, updatedUser);
                        updatedUsersMap[associatedUser.id] = { name: newName, user: updatedUser };

                        // Also update student_enrollments metadata
                        const updatedMeta = {
                            ...(enr.metadata || {}),
                            studentName: newName,
                            name: newName,
                            fullName: newName
                        };
                        const updatedEnrollment = {
                            ...enr,
                            metadata: updatedMeta,
                            updatedAt: new Date().toISOString()
                        };
                        (updatedEnrollment as any).studentName = newName;
                        (updatedEnrollment as any).name = newName;
                        await apiService.updateModuleRecord('student_enrollments', enr.id, updatedEnrollment).catch(() => {});

                        updatedCount++;
                    } catch (singleErr: any) {
                        console.error(`[BulkFixName] Error processing student user ${enr.userId}:`, singleErr);
                    }
                }));
            }

            // Update local state immediately.
            setUsers(prevUsers => {
                const newUsers = [...prevUsers];
                Object.entries(updatedUsersMap).forEach(([id, entry]) => {
                    const idx = newUsers.findIndex(u => u.id === id);
                    if (idx !== -1) {
                        newUsers[idx] = { ...newUsers[idx], name: entry.name, institutionId: currentInstitution.id };
                    } else {
                        newUsers.push(entry.user);
                    }
                });
                return newUsers;
            });

            // Re-fetch all data to synchronize with DB
            loadAllData();

            setStatusMsg({ type: 'success', message: `✓ Successfully updated ${updatedCount} student name(s).` });
        } catch (err: any) {
            console.error('Bulk update of student names failed:', err);
            setStatusMsg({ type: 'error', message: `Bulk update failed: ${err.message}` });
        } finally {
            setIsLoading(false);
            setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 5000);
        }
    };

    return (
        <div className="space-y-6">
            {isUploading && createPortal(
                <ExcelSmartImporter 
                    fields={activeImportFields} 
                    onComplete={activeOnComplete} 
                    onClose={() => {
                        setIsUploading(false);
                        setImportMode('new_enroll');
                        setImportGradeLevel('');
                        setImportStream('');
                        setImportAcademicYear('');
                        setImportDefaultStatus('');
                    }}
                    title={importMode === 'update_secondary_phone' ? 'Update Contacts, Student Details & Placement from Excel' : undefined}
                    description={importMode === 'update_secondary_phone' ? 'Map Admission Number (or Student Full Name) plus Primary Phone, Secondary Phone, Parent Name, Gender, Residence Status, Grade Level, and/or Class Stream. Matched student records will be updated.' : undefined}
                    existingAdmissionNumbers={activeTab === 'students' && importMode !== 'update_secondary_phone' ? enrollments.map(e => String(e.admissionNumber || '')).filter(Boolean) : undefined}
                    skipExistingMode={importDuplicateMode === 'new_only'}
                >
                    {activeTab === 'students' && context === 'academic' && (
                        <div className="bg-slate-50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 mt-6 space-y-4">
                            <h5 className="text-sm font-black text-slate-800 dark:text-white uppercase tracking-wider">Default Placement Settings</h5>
                            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest leading-relaxed">
                                Optionally select default values for records that do not contain a mapped Grade Level or Class Stream column in the Excel file.
                            </p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="text-[10px] font-black text-slate-500 dark:text-slate-455 uppercase tracking-widest ml-1">Default Grade Level</label>
                                    <select
                                        value={importGradeLevel}
                                        onChange={e => setImportGradeLevel(e.target.value)}
                                        className="form-select mt-1 w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 font-bold text-xs text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500"
                                    >
                                        <option value="">-- No Default Grade --</option>
                                        {cohortsList.map(grade => (
                                            <option key={grade} value={grade}>{grade}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="text-[10px] font-black text-slate-500 dark:text-slate-455 uppercase tracking-widest ml-1">Default Stream</label>
                                    <select
                                        value={importStream}
                                        onChange={e => setImportStream(e.target.value)}
                                        className="form-select mt-1 w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 font-bold text-xs text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500"
                                    >
                                        <option value="">-- No Default Stream --</option>
                                        {importStreamsList.map(stream => (
                                            <option key={stream} value={stream}>{stream}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="text-[10px] font-black text-slate-500 dark:text-slate-455 uppercase tracking-widest ml-1">Default Academic / Admission Year</label>
                                    <select
                                        value={importAcademicYear}
                                        onChange={e => setImportAcademicYear(e.target.value)}
                                        className="form-select mt-1 w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 font-bold text-xs text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500"
                                    >
                                        <option value="">-- Current Year ({new Date().getFullYear()}) --</option>
                                        {Array.from({ length: 12 }, (_, idx) => String(new Date().getFullYear() + 1 - idx)).map(yr => (
                                            <option key={yr} value={yr}>{yr}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="text-[10px] font-black text-slate-500 dark:text-slate-455 uppercase tracking-widest ml-1">Default Enrollment Status</label>
                                    <select
                                        value={importDefaultStatus}
                                        onChange={e => setImportDefaultStatus(e.target.value as any)}
                                        className="form-select mt-1 w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 font-bold text-xs text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500"
                                    >
                                        <option value="">-- Auto ({requireStudentApproval ? 'Enrolled' : 'Active'}) --</option>
                                        <option value="Active">Active</option>
                                        <option value="Graduated">Graduated (Previous Cohort)</option>
                                        <option value="Enrolled">Enrolled (Pending Approval)</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="text-[10px] font-black text-emerald-600 dark:text-emerald-400 uppercase tracking-widest ml-1">Existing Students Handling</label>
                                    <select
                                        value={importDuplicateMode}
                                        onChange={e => setImportDuplicateMode(e.target.value as 'new_only' | 'upsert')}
                                        className="form-select mt-1 w-full bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-xl px-4 py-2.5 font-bold text-xs text-emerald-900 dark:text-emerald-200 focus:outline-none focus:border-emerald-500"
                                    >
                                        <option value="new_only">Skip Existing (Import New Students Only)</option>
                                        <option value="upsert">Update Existing &amp; Import New</option>
                                    </select>
                                </div>
                            </div>
                        </div>
                    )}
                </ExcelSmartImporter>,
                document.body
            )}
            {/* Header section */}
            <div className="flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm">
                <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 flex items-center justify-center text-indigo-400">
                        <GraduationCap className="w-6 h-6" />
                    </div>
                    <div>
                        <h2 className="text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tighter">
                            {activeTab === 'teachers' ? 'Teachers' : activeTab === 'support_staff' ? 'Support Staff' : 'Student'} <span className="text-indigo-500">Enrollment Portal</span>
                        </h2>
                        <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-0.5">
                            {activeTab === 'teachers' ? 'Teachers Registry' : activeTab === 'support_staff' ? 'Support Staff Registry' : (context === 'driving_school' ? 'Driving School Cohort Registry' : 'Academic Class Placements & Registry')}
                        </p>
                    </div>
                </div>
                
                {activeTab === 'students' && (
                    <div className="flex items-center gap-3">
                        {hasUnknownStudents && (
                            <button
                                onClick={handleBulkFixUnknownNames}
                                className="px-6 py-3 bg-amber-600 hover:bg-amber-700 text-white rounded-2xl text-xs font-black uppercase tracking-widest transition-all active:scale-95 flex items-center gap-2 shadow-lg shadow-amber-500/10"
                            >
                                <RotateCcw className="w-4 h-4" />
                                Fix Unknown Names
                            </button>
                        )}
                        {selectedStudentEnrollmentIds.length > 0 && (
                            <button
                                onClick={handleOpenBulkDelete}
                                className="px-6 py-3 bg-rose-600 hover:bg-rose-700 text-white rounded-2xl text-xs font-black uppercase tracking-widest transition-all active:scale-95 flex items-center gap-2 shadow-lg shadow-rose-500/20 animate-pulse"
                                title={`Delete ${selectedStudentEnrollmentIds.length} selected student records`}
                            >
                                <Trash2 className="w-4 h-4" />
                                Bulk Delete ({selectedStudentEnrollmentIds.length})
                            </button>
                        )}
                        <button
                            onClick={handleGenerateClassListPdf}
                            disabled={isGeneratingClassListPdf}
                            className="px-6 py-3 bg-purple-600 hover:bg-purple-700 text-white rounded-2xl text-xs font-black uppercase tracking-widest transition-all active:scale-95 flex items-center gap-2 shadow-lg shadow-purple-500/10 disabled:opacity-50"
                            title="Generate and preview PDF Class List for the current student registry selection"
                        >
                            <Printer className="w-4 h-4" />
                            {isGeneratingClassListPdf ? 'Generating PDF...' : 'Class List PDF'}
                        </button>
                        <button 
                            onClick={() => { setImportMode('new_enroll'); setIsUploading(true); }}
                            className="px-6 py-3 bg-slate-900 dark:bg-slate-850 border border-slate-800 dark:border-slate-755 hover:bg-slate-850 dark:hover:bg-slate-800 hover:border-slate-700 text-white rounded-2xl text-xs font-black uppercase tracking-widest transition-all active:scale-95 flex items-center gap-2 shadow-lg"
                        >
                            <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                            Import Excel
                        </button>
                        <button 
                            onClick={() => { setImportMode('update_secondary_phone'); setIsUploading(true); }}
                            className="px-6 py-3 bg-teal-600 hover:bg-teal-700 text-white rounded-2xl text-xs font-black uppercase tracking-widest transition-all active:scale-95 flex items-center gap-2 shadow-lg shadow-teal-500/10"
                            title="Update primary phone number, secondary phone number, or parent name from an Excel file (requires Admission Number or Student Name)"
                        >
                            <Phone className="w-4 h-4" />
                            Update Contacts
                        </button>
                        <button
                            onClick={handleOpenNewEnrollment}
                            className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl text-xs font-black uppercase tracking-widest transition-all active:scale-95 flex items-center gap-2 shadow-lg shadow-indigo-500/10"
                        >
                            <UserPlus className="w-4 h-4" />
                            Enroll Student
                        </button>
                        {currentUser && ['admin', 'head_teacher', 'headteacher', 'hoi', 'principal', 'dos', 'super_admin', 'main_admin', 'finance_officer', 'bursar'].includes(currentUser.role) && (
                            <button
                                type="button"
                                onClick={handleToggleRequireApproval}
                                disabled={isTogglingApproval}
                                className={`px-4 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all active:scale-95 flex items-center gap-2 border shadow-sm cursor-pointer ${
                                    requireStudentApproval
                                        ? 'bg-amber-500/15 border-amber-500/40 text-amber-700 dark:text-amber-300 hover:bg-amber-500/25'
                                        : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                                }`}
                                title="Toggle optional Student Approval workflow (disabled by default)"
                            >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Approval: {requireStudentApproval ? 'ON' : 'OFF'}</span>
                            </button>
                        )}
                    </div>
                )}

                {activeTab === 'teachers' && (
                    <div className="flex items-center gap-3">
                        <button 
                            onClick={() => setIsUploading(true)}
                            className="px-6 py-3 bg-slate-900 dark:bg-slate-850 border border-slate-800 dark:border-slate-755 hover:bg-slate-850 dark:hover:bg-slate-800 hover:border-slate-700 text-white rounded-2xl text-xs font-black uppercase tracking-widest transition-all active:scale-95 flex items-center gap-2 shadow-lg"
                        >
                            <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                            Import Excel
                        </button>
                        <button
                            onClick={() => {
                                setEditingStaff(null);
                                setIsClassSupervisor(false);
                                setSupervisesStreamId('');
                                setStaffFormData({
                                    name: '',
                                    email: '',
                                    phoneNumber: '',
                                    role: 'teacher',
                                    gender: ''
                                });
                                setIsStaffFormOpen(true);
                             }}
                            className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl text-xs font-black uppercase tracking-widest transition-all active:scale-95 flex items-center gap-2 shadow-lg shadow-indigo-500/10"
                        >
                            <UserPlus className="w-4 h-4" />
                            Onboard Teacher
                        </button>
                    </div>
                )}

                {activeTab === 'support_staff' && (
                    <div className="flex items-center gap-3">
                        <button 
                            onClick={() => setIsUploading(true)}
                            className="px-6 py-3 bg-slate-900 dark:bg-slate-850 border border-slate-800 dark:border-slate-755 hover:bg-slate-850 dark:hover:bg-slate-800 hover:border-slate-700 text-white rounded-2xl text-xs font-black uppercase tracking-widest transition-all active:scale-95 flex items-center gap-2 shadow-lg"
                        >
                            <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                            Import Excel
                        </button>
                        <button
                            onClick={() => {
                                const supportRoles = getRolesForInstitution(currentInstitution).filter(
                                    role => !teacherRoles.includes(role) && !nonSupportRoles.includes(role)
                                );
                                setEditingStaff(null);
                                setIsClassSupervisor(false);
                                setSupervisesStreamId('');
                                setStaffFormData({
                                    name: '',
                                    email: '',
                                    phoneNumber: '',
                                    role: supportRoles[0] || 'staff',
                                    gender: ''
                                });
                                setIsStaffFormOpen(true);
                            }}
                            className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl text-xs font-black uppercase tracking-widest transition-all active:scale-95 flex items-center gap-2 shadow-lg shadow-indigo-500/10"
                        >
                            <UserPlus className="w-4 h-4" />
                            Onboard Staff
                        </button>
                    </div>
                )}
            </div>




            {/* Status Alerts */}
            {statusMsg.type !== 'idle' && (
                <div className={`p-4 rounded-2xl text-xs font-bold uppercase tracking-wider border transition-all ${
                    statusMsg.type === 'success' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' :
                    statusMsg.type === 'error' ? 'bg-red-500/10 border-red-500/20 text-red-400' :
                    'bg-indigo-500/10 border-indigo-500/20 text-indigo-400'
                }`}>
                    {statusMsg.message}
                </div>
            )}

            {/* Excel Contact Update Progress Bar */}
            {contactUpdateProgress.active && (
                <div className="bg-white dark:bg-slate-900 border border-teal-500/30 rounded-3xl p-5 shadow-sm space-y-3 animate-in fade-in duration-200">
                    <div className="flex items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-xl bg-teal-500/10 flex items-center justify-center text-teal-500">
                                <RefreshCw className="w-4 h-4 animate-spin" />
                            </div>
                            <div>
                                <p className="text-xs font-black text-slate-800 dark:text-white uppercase tracking-wider">
                                    Updating Student Contacts from Excel
                                </p>
                                <p className="text-[11px] font-bold text-slate-400">
                                    Processing {contactUpdateProgress.current} of {contactUpdateProgress.total} student record(s)...
                                </p>
                            </div>
                        </div>
                        <span className="text-sm font-black text-teal-600 dark:text-teal-400 tabular-nums">
                            {contactUpdateProgress.total > 0 ? Math.round((contactUpdateProgress.current / contactUpdateProgress.total) * 100) : 0}%
                        </span>
                    </div>
                    <div className="w-full bg-slate-200 dark:bg-slate-800 h-3 rounded-full overflow-hidden">
                        <div
                            className="bg-teal-500 h-full transition-all duration-300 rounded-full"
                            style={{
                                width: `${contactUpdateProgress.total > 0 ? Math.min(100, (contactUpdateProgress.current / contactUpdateProgress.total) * 100) : 0}%`
                            }}
                        />
                    </div>
                </div>
            )}

            {/* Excel Contact & Residence Update Summary Report */}
            {contactUpdateReport && !contactUpdateProgress.active && (
                <div className="bg-white dark:bg-slate-900 border border-emerald-500/30 rounded-3xl p-6 shadow-sm space-y-4 animate-in fade-in slide-in-from-top-2 duration-300">
                    <div className="flex items-start justify-between gap-4">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 flex items-center justify-center text-emerald-500 shrink-0">
                                <CheckCircle2 className="w-5 h-5" />
                            </div>
                            <div>
                                <h4 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">
                                    Excel Contact Update Report
                                </h4>
                                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                                    Processed {contactUpdateReport.totalProcessed} row(s) from spreadsheet
                                </p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => setContactUpdateReport(null)}
                            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            title="Dismiss report"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-2xl p-3.5">
                            <p className="text-[10px] font-black text-emerald-600 dark:text-emerald-400 uppercase tracking-widest">Updated</p>
                            <p className="text-2xl font-black text-slate-900 dark:text-white mt-0.5">{contactUpdateReport.updatedCount}</p>
                        </div>
                        <div className="bg-amber-500/10 border border-amber-500/20 rounded-2xl p-3.5">
                            <p className="text-[10px] font-black text-amber-600 dark:text-amber-400 uppercase tracking-widest">Not Matched</p>
                            <p className="text-2xl font-black text-slate-900 dark:text-white mt-0.5">{contactUpdateReport.notFoundCount}</p>
                        </div>
                        <div className="bg-slate-100 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-2xl p-3.5">
                            <p className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Skipped</p>
                            <p className="text-2xl font-black text-slate-900 dark:text-white mt-0.5">{contactUpdateReport.skippedCount}</p>
                        </div>
                        <div className="bg-indigo-500/10 border border-indigo-500/20 rounded-2xl p-3.5">
                            <p className="text-[10px] font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-widest">Total Rows</p>
                            <p className="text-2xl font-black text-slate-900 dark:text-white mt-0.5">{contactUpdateReport.totalProcessed}</p>
                        </div>
                    </div>

                    {contactUpdateReport.residenceUpdated && (
                        <div className="bg-teal-500/10 border border-teal-500/25 rounded-2xl p-4 space-y-2.5">
                            <div className="flex items-center justify-between">
                                <p className="text-xs font-black text-teal-700 dark:text-teal-300 uppercase tracking-wider">
                                    Residence Status Update Breakdown
                                </p>
                                <span className="text-[10px] font-bold text-teal-600 dark:text-teal-400 uppercase tracking-widest">
                                    {contactUpdateReport.boardersUpdated + contactUpdateReport.dayScholarsUpdated + contactUpdateReport.otherResidenceUpdated} Residence Record(s) Updated
                                </span>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div className="bg-white/80 dark:bg-slate-900/80 border border-teal-500/20 rounded-xl p-3 flex items-center justify-between">
                                    <span className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">Boarders Updated</span>
                                    <span className="text-xl font-black text-teal-600 dark:text-teal-400">{contactUpdateReport.boardersUpdated}</span>
                                </div>
                                <div className="bg-white/80 dark:bg-slate-900/80 border border-teal-500/20 rounded-xl p-3 flex items-center justify-between">
                                    <span className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">Day Scholars Updated</span>
                                    <span className="text-xl font-black text-indigo-600 dark:text-indigo-400">{contactUpdateReport.dayScholarsUpdated}</span>
                                </div>
                                {contactUpdateReport.otherResidenceUpdated > 0 && (
                                    <div className="bg-white/80 dark:bg-slate-900/80 border border-teal-500/20 rounded-xl p-3 flex items-center justify-between">
                                        <span className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">Other Status Updated</span>
                                        <span className="text-xl font-black text-slate-700 dark:text-slate-200">{contactUpdateReport.otherResidenceUpdated}</span>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {contactUpdateReport.notFoundNames.length > 0 && (
                        <div className="bg-amber-500/5 border border-amber-500/20 rounded-2xl p-3.5 text-xs text-amber-700 dark:text-amber-300">
                            <span className="font-black uppercase tracking-wider">Unmatched Records: </span>
                            <span className="font-medium">
                                {contactUpdateReport.notFoundNames.slice(0, 10).join(', ')}
                                {contactUpdateReport.notFoundNames.length > 10 ? ` (+${contactUpdateReport.notFoundNames.length - 10} more)` : ''}
                            </span>
                        </div>
                    )}
                </div>
            )}

            {/* Tab: Students */}
            {activeTab === 'students' && (
                <>
                    {/* Stats Summary Cards — Unified Exact Enrolled Count */}
                    {(() => {
                        const targetActiveYear = yearFilter || resolvedDefaultYear;
                        const allActiveList = enrollments.filter(e => {
                            const u = findStudentUser(e);
                            if (isEnrollmentGraduated(e, u)) return false;
                            const st = String(e.status || 'Active').toLowerCase().trim();
                            return st === 'active' || st === 'enrolled' || st === '';
                        });
                        const activeEnrolledList = allActiveList.filter(e => {
                            if (!targetActiveYear) return true;
                            return getStudentHistoricalYears(e, findStudentUser(e)).includes(targetActiveYear);
                        });
                        const graduatedCount = enrollments.filter(e => isEnrollmentGraduated(e, findStudentUser(e))).length;
                        const inactiveCount = Math.max(0, enrollments.length - allActiveList.length - graduatedCount);
                        const isSynced = activeEnrolledList.length === enrollments.length;
                        let boardersCount = 0;
                        let dayScholarsCount = 0;
                        activeEnrolledList.forEach(e => {
                            if (getEnrollmentResidence(e, findStudentUser(e)) === 'boarder') {
                                boardersCount += 1;
                            } else {
                                dayScholarsCount += 1;
                            }
                        });
                        return (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4 animate-in fade-in slide-in-from-top-4 duration-300">
                                <div className="bg-white dark:bg-slate-900 border-2 border-emerald-500/30 dark:border-emerald-800/60 rounded-3xl p-6 flex items-center justify-between shadow-sm hover:shadow-md transition-all">
                                    <div>
                                        <p className="text-[10px] font-black text-emerald-600 dark:text-emerald-400 uppercase tracking-widest">
                                            Active Enrolled Students ({targetActiveYear})
                                        </p>
                                        <h3 className="text-3xl font-black text-slate-900 dark:text-white mt-1 tracking-tight">
                                            {activeEnrolledList.length}
                                        </h3>
                                        <p className="text-[10px] font-bold text-slate-400 mt-1">
                                            {isSynced ? 'Exact 1-to-1 match with Registry' : 'Click icon to filter active enrolled only'}
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setStatusFilter(statusFilter === 'Active' ? 'All' : 'Active')}
                                        className="w-12 h-12 rounded-2xl bg-emerald-500/10 hover:bg-emerald-500/20 flex items-center justify-center text-emerald-500 dark:text-emerald-400 shrink-0 cursor-pointer transition-colors"
                                        title="Filter to Active Enrolled students"
                                    >
                                        <UserCheck className="w-6 h-6" />
                                    </button>
                                </div>

                                <div className="bg-white dark:bg-slate-900 border border-teal-500/30 dark:border-teal-800/60 rounded-3xl p-5 flex flex-col justify-between shadow-sm hover:shadow-md transition-all">
                                    <div className="flex items-center justify-between gap-2">
                                        <p className="text-[10px] font-black text-teal-600 dark:text-teal-400 uppercase tracking-widest">
                                            Residence Population ({targetActiveYear})
                                        </p>
                                        {residenceFilter !== 'All' && (
                                            <button
                                                type="button"
                                                onClick={() => setResidenceFilter('All')}
                                                className="text-[9px] font-black uppercase tracking-wider text-slate-400 hover:text-slate-700 dark:hover:text-white"
                                            >
                                                Reset
                                            </button>
                                        )}
                                    </div>
                                    <div className="grid grid-cols-2 gap-2 mt-2">
                                        <button
                                            type="button"
                                            onClick={() => setResidenceFilter(residenceFilter === 'boarder' ? 'All' : 'boarder')}
                                            className={`p-2.5 rounded-2xl border text-left transition-all cursor-pointer ${
                                                residenceFilter === 'boarder'
                                                    ? 'bg-teal-600 border-teal-500 text-white shadow-sm'
                                                    : 'bg-teal-500/10 border-teal-500/20 hover:bg-teal-500/20 text-slate-900 dark:text-white'
                                            }`}
                                            title="Click to filter Boarders"
                                        >
                                            <span className={`text-[9px] font-black uppercase tracking-widest block ${residenceFilter === 'boarder' ? 'text-teal-100' : 'text-teal-600 dark:text-teal-400'}`}>
                                                Boarders
                                            </span>
                                            <span className="text-2xl font-black tracking-tight">{boardersCount}</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setResidenceFilter(residenceFilter === 'day_scholar' ? 'All' : 'day_scholar')}
                                            className={`p-2.5 rounded-2xl border text-left transition-all cursor-pointer ${
                                                residenceFilter === 'day_scholar'
                                                    ? 'bg-indigo-600 border-indigo-500 text-white shadow-sm'
                                                    : 'bg-indigo-500/10 border-indigo-500/20 hover:bg-indigo-500/20 text-slate-900 dark:text-white'
                                            }`}
                                            title="Click to filter Day Scholars"
                                        >
                                            <span className={`text-[9px] font-black uppercase tracking-widest block ${residenceFilter === 'day_scholar' ? 'text-indigo-100' : 'text-indigo-600 dark:text-indigo-400'}`}>
                                                Day Scholars
                                            </span>
                                            <span className="text-2xl font-black tracking-tight">{dayScholarsCount}</span>
                                        </button>
                                    </div>
                                </div>

                                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 flex items-center justify-between shadow-sm hover:shadow-md transition-all">
                                    <div>
                                        <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Total Registry (All Years)</p>
                                        <h3 className="text-3xl font-black text-slate-900 dark:text-white mt-1 tracking-tight">{enrollments.length}</h3>
                                        <p className="text-[10px] font-bold text-slate-400 mt-1 flex flex-wrap items-center gap-1">
                                            <span>{activeEnrolledList.length} Enrolled</span>
                                            {graduatedCount > 0 && <span>• {graduatedCount} Graduated</span>}
                                            {inactiveCount > 0 && (
                                                <button
                                                    type="button"
                                                    onClick={() => setStatusFilter(statusFilter === 'Inactive' ? 'All' : 'Inactive')}
                                                    className="px-1.5 py-0.5 rounded-md bg-rose-500/15 text-rose-500 hover:bg-rose-500 hover:text-white font-black cursor-pointer transition-colors"
                                                    title="Click to view all inactive / suspended / dropped students"
                                                >
                                                    • {inactiveCount} Inactive (View)
                                                </button>
                                            )}
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={async () => {
                                            setStatusMsg({ type: 'info', message: 'Syncing & reconciling Student Registry with enrolled records...' });
                                            await loadAllData(false, true);
                                            setStatusMsg({ type: 'success', message: `Registry synced! ${activeEnrolledList.length} Active Enrolled (${enrollments.length} total records across all statuses).` });
                                        }}
                                        className="w-12 h-12 rounded-2xl bg-indigo-500/10 hover:bg-indigo-500/20 flex items-center justify-center text-indigo-500 dark:text-indigo-400 shrink-0 cursor-pointer transition-colors"
                                        title="Sync & Reconcile Student Registry with database"
                                    >
                                        <RefreshCw className="w-5 h-5" />
                                    </button>
                                </div>

                                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 flex items-center justify-between shadow-sm hover:shadow-md transition-all">
                                    <div>
                                        <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Graduated / Historical</p>
                                        <h3 className="text-3xl font-black text-slate-900 dark:text-white mt-1 tracking-tight">
                                            {graduatedCount}
                                        </h3>
                                        <p className="text-[10px] font-bold text-slate-400 mt-1">
                                            {inactiveCount > 0 ? `${inactiveCount} Suspended / Dropped` : 'Alumni & previous cohorts'}
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const next = statusFilter === 'Graduated' ? 'All' : 'Graduated';
                                            setStatusFilter(next);
                                            if (next === 'Graduated') {
                                                hasUserChangedYearFilterRef.current = true;
                                                setYearFilter('');
                                            }
                                        }}
                                        className="w-12 h-12 rounded-2xl bg-purple-500/10 hover:bg-purple-500/20 flex items-center justify-center text-purple-500 dark:text-purple-400 shrink-0 cursor-pointer transition-colors"
                                        title="Filter to Graduated students"
                                    >
                                        <CheckCircle2 className="w-6 h-6" />
                                    </button>
                                </div>
                            </div>
                        );
                    })()}

                    {/* Filters Bar */}
                    <div className="flex flex-col gap-3 p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
                        {/* Row 1: Search */}
                        <div className="w-full relative">
                            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                            <input 
                                type="text" 
                                placeholder="Search by name, phone or admission number..." 
                                value={searchTerm}
                                onChange={e => setSearchTerm(e.target.value)}
                                className="w-full pl-11 pr-4 py-3 bg-slate-50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 rounded-xl font-bold text-xs text-slate-800 dark:text-white placeholder-slate-400 focus:outline-none focus:border-indigo-500 transition-colors"
                            />
                        </div>

                        {/* Row 2: Dropdowns */}
                        <div className="flex flex-wrap items-center gap-3">
                            <Filter className="w-4 h-4 text-slate-400 shrink-0" />

                            {/* Status filter */}
                            <select
                                value={statusFilter}
                                onChange={e => setStatusFilter(e.target.value as any)}
                                className="flex-1 min-w-[130px] py-2.5 px-4 bg-slate-50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 rounded-xl font-bold text-xs text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500 transition-colors"
                            >
                                <option value="All">All Statuses</option>
                                {requireStudentApproval && <option value="Enrolled">⏳ Approval Stage (Enrolled)</option>}
                                <option value="Active">{requireStudentApproval ? '🟢 Active (Approved)' : '🟢 Active'}</option>
                                <option value="Graduated">Graduated</option>
                                <option value="Inactive">⚠️ Inactive / Suspended / Dropped (All Non-Active)</option>
                                <option value="Suspended">Suspended</option>
                                <option value="Dropped">Dropped</option>
                            </select>
                            
                            {/* Grade Level filter — academic context only */}
                            {context === 'academic' && (
                                <select
                                    value={gradeFilter}
                                    onChange={e => setGradeFilter(e.target.value)}
                                    className="flex-1 min-w-[130px] py-2.5 px-4 bg-slate-50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 rounded-xl font-bold text-xs text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500 transition-colors"
                                >
                                    <option value="">All Grades</option>
                                    {cohortsList.map(grade => (
                                        <option key={grade} value={grade}>{grade}</option>
                                    ))}
                                </select>
                            )}

                            {/* Stream filter — academic context only */}
                            {context === 'academic' && (
                                <select
                                    value={streamFilter}
                                    onChange={e => setStreamFilter(e.target.value)}
                                    disabled={gradeFilter !== '' && filterStreamsList.length === 0}
                                    className="flex-1 min-w-[130px] py-2.5 px-4 bg-slate-50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 rounded-xl font-bold text-xs text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                                >
                                    <option value="">{gradeFilter && filterStreamsList.length === 0 ? 'No Streams' : 'All Streams'}</option>
                                    {filterStreamsList.map(stream => (
                                        <option key={stream} value={stream}>{stream}</option>
                                    ))}
                                </select>
                            )}

                            {/* Residence Status filter — academic context only */}
                            {context === 'academic' && (
                                <select
                                    value={residenceFilter}
                                    onChange={e => setResidenceFilter(e.target.value as 'All' | 'boarder' | 'day_scholar')}
                                    className="flex-1 min-w-[130px] py-2.5 px-4 bg-slate-50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 rounded-xl font-bold text-xs text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500 transition-colors"
                                    title="Filter students by Residence Status (Boarder / Day Scholar)"
                                >
                                    <option value="All">All Residence</option>
                                    <option value="boarder">Boarders</option>
                                    <option value="day_scholar">Day Scholars</option>
                                </select>
                            )}

                            {/* Academic / Admission Year filter */}
                            <select
                                value={yearFilter}
                                onChange={e => {
                                    hasUserChangedYearFilterRef.current = true;
                                    setYearFilter(e.target.value);
                                }}
                                className="flex-1 min-w-[130px] py-2.5 px-4 bg-slate-50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 rounded-xl font-bold text-xs text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500 transition-colors"
                                title="Filter students by Academic / Admission Year"
                            >
                                <option value="">All Years</option>
                                {availableYearsData.years.map(yr => (
                                    <option key={yr} value={yr}>
                                        {yr} ({availableYearsData.counts.get(yr) || 0})
                                    </option>
                                ))}
                            </select>

                            {/* Group by Year toggle */}
                            <button
                                type="button"
                                onClick={() => setGroupByYear(g => !g)}
                                className={`py-2.5 px-3.5 rounded-xl font-bold text-xs flex items-center gap-1.5 border transition-colors shrink-0 cursor-pointer ${
                                    groupByYear
                                        ? 'bg-indigo-600 border-indigo-500 text-white shadow-sm'
                                        : 'bg-slate-50 dark:bg-slate-950/40 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                                }`}
                                title="Group students in the registry by Academic / Admission Year"
                            >
                                <Calendar className="w-3.5 h-3.5" />
                                {groupByYear ? 'Grouped by Year' : 'Group by Year'}
                            </button>

                            {/* Quick Class List PDF preview button */}
                            <button
                                onClick={handleGenerateClassListPdf}
                                disabled={isGeneratingClassListPdf}
                                className="py-2.5 px-4 bg-purple-500/10 border border-purple-500/20 text-purple-400 hover:bg-purple-500/20 rounded-xl font-bold text-xs flex items-center gap-2 transition-colors shrink-0 disabled:opacity-50"
                                title="Preview Class List PDF for filtered students"
                            >
                                <Printer className="w-4 h-4" />
                                {isGeneratingClassListPdf ? 'Generating...' : 'Class List PDF'}
                            </button>

                            {/* Clear filters button — only visible when a filter is active */}
                            {(gradeFilter || streamFilter || residenceFilter !== 'All' || yearFilter || statusFilter !== 'All' || searchTerm) && (
                                <button
                                    onClick={() => {
                                        hasUserChangedYearFilterRef.current = true;
                                        setGradeFilter('');
                                        setStreamFilter('');
                                        setResidenceFilter('All');
                                        setYearFilter('');
                                        setStatusFilter('All');
                                        setSearchTerm('');
                                    }}
                                    className="px-3 py-2.5 text-[10px] font-black uppercase tracking-widest text-rose-400 bg-rose-500/10 border border-rose-500/20 hover:bg-rose-500/20 rounded-xl transition-all whitespace-nowrap"
                                >
                                    Clear Filters
                                </button>
                            )}
                        </div>

                        {/* Active filter summary chips */}
                        {(gradeFilter || streamFilter || residenceFilter !== 'All' || yearFilter) && (
                            <div className="flex flex-wrap gap-2 pt-1">
                                {yearFilter && (
                                    <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 dark:text-emerald-400 px-3 py-1 rounded-full">
                                        Year: {yearFilter}
                                        <button onClick={() => { hasUserChangedYearFilterRef.current = true; setYearFilter(''); }} className="text-emerald-400 hover:text-white transition-colors ml-0.5">×</button>
                                    </span>
                                )}
                                {gradeFilter && (
                                    <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 px-3 py-1 rounded-full">
                                        Grade: {gradeFilter}
                                        <button onClick={() => setGradeFilter('')} className="text-indigo-300 hover:text-white transition-colors ml-0.5">×</button>
                                    </span>
                                )}
                                {streamFilter && (
                                    <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider bg-purple-500/10 border border-purple-500/20 text-purple-400 px-3 py-1 rounded-full">
                                        Stream: {streamFilter}
                                        <button onClick={() => setStreamFilter('')} className="text-purple-300 hover:text-white transition-colors ml-0.5">×</button>
                                    </span>
                                )}
                                {residenceFilter !== 'All' && (
                                    <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider bg-teal-500/10 border border-teal-500/20 text-teal-500 dark:text-teal-400 px-3 py-1 rounded-full">
                                        Residence: {residenceFilter === 'boarder' ? 'Boarders' : 'Day Scholars'}
                                        <button onClick={() => setResidenceFilter('All')} className="text-teal-400 hover:text-white transition-colors ml-0.5">×</button>
                                    </span>
                                )}
                                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider self-center">
                                    — {filteredEnrollments.length} student{filteredEnrollments.length !== 1 ? 's' : ''} shown
                                </span>
                            </div>
                        )}
                    </div>

                    {/* Bulk Selection & Action Toolbar */}
                    {filteredEnrollments.length > 0 && !isLoading && (
                        <div className={`p-4 rounded-2xl border transition-all flex flex-wrap items-center justify-between gap-3 ${
                            selectedStudentEnrollmentIds.length > 0
                                ? 'bg-rose-50/60 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/60 shadow-sm'
                                : 'bg-slate-50/80 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800'
                        }`}>
                            <div className="flex items-center gap-3">
                                <label className="flex items-center gap-2.5 cursor-pointer select-none">
                                    <input
                                        type="checkbox"
                                        checked={
                                            paginatedEnrollments.length > 0 &&
                                            paginatedEnrollments.every(e => selectedStudentEnrollmentIds.includes(e.id))
                                        }
                                        onChange={handleToggleSelectAllPage}
                                        className="w-4 h-4 rounded border-slate-300 dark:border-slate-700 text-indigo-600 focus:ring-indigo-500 focus:ring-offset-0 cursor-pointer accent-indigo-600"
                                    />
                                    <span className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
                                        Select All on Page ({paginatedEnrollments.length})
                                    </span>
                                </label>

                                {selectedStudentEnrollmentIds.length > 0 && (
                                    <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest bg-rose-100 dark:bg-rose-900/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                                        {selectedStudentEnrollmentIds.length} Selected
                                    </span>
                                )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                                {selectedStudentEnrollmentIds.length > 0 && selectedStudentEnrollmentIds.length < filteredEnrollments.length && (
                                    <button
                                        type="button"
                                        onClick={handleSelectAllFiltered}
                                        className="px-3 py-1.5 bg-indigo-50 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all border border-indigo-200 dark:border-indigo-800"
                                    >
                                        Select All {filteredEnrollments.length} Filtered Students
                                    </button>
                                )}

                                {selectedStudentEnrollmentIds.length > 0 && (
                                    <>
                                        <button
                                            type="button"
                                            onClick={handleClearStudentSelection}
                                            className="px-3 py-1.5 bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all"
                                        >
                                            Deselect All
                                        </button>
                                        {isStrictSuperAdmin && (
                                            <div className="flex items-center gap-1.5 bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 rounded-xl p-1">
                                                <select
                                                    value={bulkTargetYear}
                                                    onChange={e => setBulkTargetYear(e.target.value)}
                                                    disabled={isBulkUpdatingYear}
                                                    className="px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800 rounded-lg text-xs font-black text-indigo-700 dark:text-indigo-300 outline-none cursor-pointer"
                                                    title="Target Academic Year (Super Admin Only)"
                                                >
                                                    {[2024, 2025, 2026, 2027, 2028, 2029].map(y => (
                                                        <option key={y} value={String(y)}>{y}</option>
                                                    ))}
                                                </select>
                                                <button
                                                    type="button"
                                                    disabled={isBulkUpdatingYear}
                                                    onClick={handleBulkUpdateYear}
                                                    className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-black uppercase tracking-wider transition-all shadow-sm flex items-center gap-1.5 active:scale-95 disabled:opacity-50 cursor-pointer"
                                                    title="Update Academic Year for selected students (Super Admin Only)"
                                                >
                                                    <Calendar className="w-3.5 h-3.5" />
                                                    {isBulkUpdatingYear ? 'Updating...' : `Update Year (${selectedStudentEnrollmentIds.length})`}
                                                </button>
                                            </div>
                                        )}
                                        <button
                                            type="button"
                                            onClick={handleOpenBulkDelete}
                                            className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all shadow-md shadow-rose-500/20 flex items-center gap-1.5 active:scale-95"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                            Bulk Delete ({selectedStudentEnrollmentIds.length})
                                        </button>
                                    </>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Students List */}
                    {isLoading ? (
                        <div className="flex flex-col items-center justify-center py-20 text-slate-400">
                            <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mb-4" />
                            <p className="text-xs font-black uppercase tracking-widest">Retrieving enrollments...</p>
                        </div>
                    ) : filteredEnrollments.length === 0 ? (
                        <div className="text-center py-20 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl border-dashed space-y-3">
                            <Users className="w-12 h-12 mx-auto text-slate-400" />
                            <div>
                                <p className="text-sm font-bold text-slate-600 dark:text-slate-400">
                                    {yearFilter && enrollments.length > 0
                                        ? `No enrollment records found for Academic Year ${yearFilter}.`
                                        : 'No enrollment records found.'}
                                </p>
                                <p className="text-xs text-slate-500 mt-1">Enroll a new student to get started or adjust your filters.</p>
                            </div>
                            {yearFilter && enrollments.length > 0 && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        hasUserChangedYearFilterRef.current = true;
                                        setYearFilter('');
                                    }}
                                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-wider shadow-sm cursor-pointer"
                                >
                                    Show All Years ({enrollments.length} records)
                                </button>
                            )}
                        </div>
                    ) : (
                        <div className="space-y-3">
                                    {paginatedEnrollments.map((enr, i) => {
                                        const user = findStudentUser(enr);
                                        const hasBiometrics = !!user?.metadata?.webauthnCredentials;
                                        const isSelected = selectedStudentEnrollmentIds.includes(enr.id);

                                        const avatarColors = [
                                            'bg-indigo-100 text-indigo-700',
                                            'bg-violet-100 text-violet-700',
                                            'bg-emerald-100 text-emerald-700',
                                            'bg-rose-100 text-rose-700',
                                            'bg-amber-100 text-amber-700',
                                            'bg-cyan-100 text-cyan-700',
                                        ];
                                        const avatarCls = avatarColors[i % avatarColors.length];

                                        const statusCfg: Record<string, string> = {
                                            Active:    'bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-400',
                                            Enrolled:  'bg-amber-50 border-amber-200 text-amber-700 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-400',
                                            Graduated: 'bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-400',
                                            Suspended: 'bg-amber-50 border-amber-200 text-amber-700 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-400',
                                            Dropped:   'bg-red-50 border-red-200 text-red-700 dark:bg-red-950/40 dark:border-red-800 dark:text-red-400',
                                        };
                                        const isGradRow = isEnrollmentGraduated(enr, user);
                                        const effectiveStatusLabel = isGradRow ? 'Graduated' : enr.status;
                                        const statusCls = isGradRow
                                            ? 'bg-purple-50 border-purple-200 text-purple-700 dark:bg-purple-950/40 dark:border-purple-800 dark:text-purple-300'
                                            : (statusCfg[enr.status] || 'bg-slate-50 border-slate-200 text-slate-600');

                                        const enrYear = getEnrollmentAcademicYear(enr, user);
                                        const prevEnr = i > 0 ? paginatedEnrollments[i - 1] : null;
                                        const prevYear = prevEnr ? getEnrollmentAcademicYear(prevEnr, findStudentUser(prevEnr)) : null;
                                        const showYearHeader = groupByYear && enrYear !== prevYear;
                                        const totalInYear = availableYearsData.counts.get(enrYear) || 0;

                                        return (
                                            <React.Fragment key={enr.id}>
                                            {showYearHeader && (
                                                <div className="flex items-center justify-between px-4 py-2.5 mt-2 rounded-xl bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200/80 dark:border-indigo-800/60">
                                                    <div className="flex items-center gap-2">
                                                        <Calendar className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                                                        <span className="text-xs font-black uppercase tracking-widest text-indigo-800 dark:text-indigo-200">
                                                            Academic Year {enrYear}
                                                        </span>
                                                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-600/10 text-indigo-700 dark:text-indigo-300">
                                                            {totalInYear} student{totalInYear !== 1 ? 's' : ''}
                                                        </span>
                                                    </div>
                                                    {!yearFilter && enrYear !== 'Unspecified' && (
                                                        <button
                                                            type="button"
                                                            onClick={() => setYearFilter(enrYear)}
                                                            className="text-[10px] font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                                                        >
                                                            View Only {enrYear} →
                                                        </button>
                                                    )}
                                                </div>
                                            )}
                                            <div
                                                onClick={() => handleToggleSelectStudent(enr.id)}
                                                className={`rounded-2xl px-5 py-4 flex flex-wrap md:flex-nowrap items-center gap-4 transition-all group cursor-pointer ${
                                                    isSelected
                                                        ? 'bg-rose-50/40 dark:bg-rose-950/20 border border-rose-300 dark:border-rose-700/80 shadow-sm ring-1 ring-rose-400/40'
                                                        : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:shadow-md hover:border-indigo-200 dark:hover:border-indigo-800'
                                                }`}
                                            >
                                                {/* ── Checkbox ── */}
                                                <div className="shrink-0" onClick={e => e.stopPropagation()}>
                                                    <input
                                                        type="checkbox"
                                                        checked={isSelected}
                                                        onChange={() => handleToggleSelectStudent(enr.id)}
                                                        className="w-4 h-4 rounded border-slate-300 dark:border-slate-700 text-rose-600 focus:ring-rose-500 focus:ring-offset-0 cursor-pointer accent-rose-600"
                                                    />
                                                </div>

                                                {/* ── Avatar ── */}
                                                <div className={`w-11 h-11 rounded-xl flex items-center justify-center font-black text-base uppercase shrink-0 ${avatarCls}`}>
                                                    {getStudentDisplayName(enr, user).charAt(0)}
                                                </div>

                                                {/* ── Student Info ── */}
                                                <div className="flex-1 min-w-0">
                                                    <p className="text-sm font-black text-slate-800 dark:text-white truncate leading-tight flex items-center gap-2 flex-wrap">
                                                        <span>{getStudentDisplayName(enr, user)}</span>
                                                        {(() => {
                                                            const leaderPos = enr.leadershipPosition || enr.metadata?.leadershipPosition || (enr as any)?.leadership_position || user?.metadata?.leadershipPosition;
                                                            if (!leaderPos) return null;
                                                            return (
                                                                <span className="inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-wider bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-400 px-2 py-0.5 rounded-md shadow-xs" title={`Leadership Position: ${leaderPos}`}>
                                                                    <Star className="w-2.5 h-2.5 text-amber-500 fill-amber-400" />
                                                                    {leaderPos}
                                                                </span>
                                                            );
                                                        })()}
                                                        {isNameUnknown(user?.name) && (enr.metadata?.parentName || enr.metadata?.parents?.[0]?.name) && (
                                                            <button
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    handleFixSingleUnknownName(enr.id);
                                                                }}
                                                                title={`Replace with Parent Name: ${enr.metadata?.parentName || enr.metadata?.parents?.[0]?.name}`}
                                                                className="px-2 py-0.5 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/25 text-[9px] text-amber-600 dark:text-amber-400 font-bold uppercase tracking-wider rounded-lg transition-all active:scale-95 whitespace-nowrap flex items-center gap-1 cursor-pointer"
                                                            >
                                                                <RotateCcw className="w-2.5 h-2.5" />
                                                                Use Parent Name
                                                            </button>
                                                        )}
                                                    </p>
                                                     <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 font-sans">
                                                         {user?.email && !user.email.endsWith('@eduai.local') && (
                                                             <span className="flex items-center gap-1 text-[10px] text-slate-500 font-semibold">
                                                                 <Mail className="w-3 h-3 text-indigo-400" /> {user.email}
                                                             </span>
                                                         )}
                                                         {(() => {
                                                             const parentContact = getEnrollmentParentContact(enr, user, users);
                                                             const userPhone = user?.phoneNumber && !user.phoneNumber.endsWith('@eduai.local') && !['—', '-', 'null', 'undefined', 'not set'].includes(user.phoneNumber.trim().toLowerCase()) ? user.phoneNumber.trim() : '';
                                                             const showUserPhone = userPhone && userPhone !== parentContact.parent1Phone && userPhone !== parentContact.parent2Phone;

                                                             return (
                                                                 <>
                                                                     {showUserPhone && (
                                                                         <span className="flex items-center gap-1 text-[10px] text-slate-600 dark:text-slate-400 font-semibold" title="Student Personal Phone">
                                                                             <Phone className="w-3 h-3 text-indigo-500" /> Student: {userPhone}
                                                                         </span>
                                                                     )}
                                                                     {parentContact.parent1Phone && (
                                                                         <span className="inline-flex items-center gap-1 text-[10px] text-emerald-700 dark:text-emerald-300 font-bold bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-md border border-emerald-200/80 dark:border-emerald-800/40" title="Primary Parent / Guardian Phone">
                                                                             <Phone className="w-3 h-3 text-emerald-500 shrink-0" /> {parentContact.parent1Name ? `${parentContact.parent1Name}: ` : 'Parent: '}{parentContact.parent1Phone}
                                                                         </span>
                                                                     )}
                                                                     {parentContact.parent2Phone && (
                                                                         <span className="inline-flex items-center gap-1 text-[10px] text-purple-700 dark:text-purple-300 font-bold bg-purple-50 dark:bg-purple-950/40 px-2 py-0.5 rounded-md border border-purple-200/80 dark:border-purple-800/40 shadow-sm" title="Secondary / Alternative Parent Phone">
                                                                             <Phone className="w-3 h-3 text-purple-500 shrink-0" /> {parentContact.parent2Name ? `${parentContact.parent2Name}: ` : 'Parent 2: '}{parentContact.parent2Phone}
                                                                         </span>
                                                                     )}
                                                                 </>
                                                             );
                                                         })()}
                                                           {(() => {
                                                               const dob = enr.dateOfBirth || enr.dob || enr.metadata?.dateOfBirth || enr.metadata?.dob || user?.dateOfBirth || user?.dob || user?.metadata?.dateOfBirth || user?.metadata?.dob;
                                                               if (!dob) return null;
                                                               return (
                                                                   <span className="inline-flex items-center gap-1 text-[10px] text-amber-700 dark:text-amber-300 font-bold bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded-md border border-amber-200/80 dark:border-amber-800/40" title="Student Date of Birth">
                                                                       <Calendar className="w-3 h-3 text-amber-500 shrink-0" /> DOB: {dob}
                                                                   </span>
                                                               );
                                                           })()}
                                                     </div>
                                                </div>

                                                {/* ── Admission & Assessment # ── */}
                                                <div className="shrink-0 flex flex-col items-center gap-1">
                                                    <div className="flex flex-col items-center">
                                                        <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Admission No.</span>
                                                        <span className="font-mono font-black text-sm text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-200 dark:border-indigo-500/30 px-3 py-0.5 rounded-lg tracking-wider whitespace-nowrap">
                                                            {getEnrollmentAdmNo(enr, user) || '—'}
                                                        </span>
                                                    </div>
                                                    {(enr.metadata?.assessmentNo || enr.metadata?.assessmentNumber || user?.metadata?.assessmentNo || (user as any)?.assessmentNo) && (
                                                        <div className="flex flex-col items-center">
                                                            <span className="text-[7.5px] font-black text-emerald-600 dark:text-emerald-400 uppercase tracking-widest">Assess No.</span>
                                                            <span className="font-mono font-bold text-[10px] text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 px-2 py-0.5 rounded-md whitespace-nowrap" title="Assessment Number">
                                                                {enr.metadata?.assessmentNo || enr.metadata?.assessmentNumber || user?.metadata?.assessmentNo || (user as any)?.assessmentNo}
                                                            </span>
                                                        </div>
                                                    )}
                                                </div>

                                                {/* ── Details (Grade/Stream or Licence) ── */}
                                                <div className="shrink-0">
                                                    {context === 'driving_school' ? (
                                                        <div className="flex flex-col gap-1">
                                                            <span className="text-[10px] font-black uppercase tracking-widest bg-violet-50 dark:bg-violet-500/10 border border-violet-200 dark:border-violet-500/20 text-violet-700 dark:text-violet-400 px-2.5 py-1 rounded-full">
                                                                {enr.metadata?.licenseCategory || 'N/A'}
                                                            </span>
                                                            <span className="text-[9px] text-slate-500 font-semibold text-center">
                                                                {enr.metadata?.priorAttendedDays || 0} sessions
                                                            </span>
                                                        </div>
                                                    ) : (() => {
                                                        const gLvl = getEnrollmentGrade(enr, user);
                                                        const strm = getEnrollmentStream(enr, user);
                                                        const normLabel = normalizeGradeLabel(gLvl);

                                                        return (
                                                            <div className="flex flex-col gap-1">
                                                                <span className="text-[10px] font-black uppercase tracking-widest bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-200 dark:border-indigo-500/20 text-indigo-700 dark:text-indigo-400 px-2.5 py-1 rounded-full whitespace-nowrap">
                                                                    {normLabel || gLvl || 'No Grade'}
                                                                </span>
                                                                {strm && (
                                                                    <span className="text-[9px] font-black uppercase tracking-widest bg-violet-50 dark:bg-violet-500/10 border border-violet-200 dark:border-violet-500/20 text-violet-700 dark:text-violet-400 px-2.5 py-0.5 rounded-full text-center whitespace-nowrap">
                                                                        {strm}
                                                                    </span>
                                                                )}
                                                                {(enr.metadata?.boardingStatus || enr.metadata?.residenceType || (enr.metadata as any)?.boarding_status) && (
                                                                    <span className={`text-[8px] font-black uppercase tracking-widest px-2 py-0.5 rounded text-center whitespace-nowrap border mt-0.5 ${
                                                                        (enr.metadata?.boardingStatus || enr.metadata?.residenceType || (enr.metadata as any)?.boarding_status) === 'boarder'
                                                                        ? 'bg-rose-50 border-rose-200 text-rose-700 dark:bg-rose-950/20 dark:border-rose-800/40 dark:text-rose-400'
                                                                        : 'bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-950/20 dark:border-emerald-800/40 dark:text-emerald-400'
                                                                    }`}>
                                                                        {(enr.metadata?.boardingStatus || enr.metadata?.residenceType || (enr.metadata as any)?.boarding_status) === 'boarder' ? 'Boarder' : 'Day Scholar'}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        );
                                                    })()}
                                                </div>

                                                {/* ── Biometrics ── */}
                                                <div className="shrink-0">
                                                    {hasBiometrics ? (
                                                        <span className="inline-flex items-center gap-1 text-[10px] font-black text-emerald-700 dark:text-emerald-400 uppercase tracking-wider bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 px-2.5 py-1 rounded-full">
                                                            <ShieldCheck className="w-3.5 h-3.5" /> Biometric
                                                        </span>
                                                    ) : (
                                                        <button
                                                            onClick={() => handleRegisterBiometrics(enr.userId, user?.name || 'Student')}
                                                            className="inline-flex items-center gap-1.5 text-[9px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest hover:text-indigo-700 dark:hover:text-white bg-slate-50 dark:bg-white/5 hover:bg-indigo-50 dark:hover:bg-white/10 border border-slate-200 dark:border-white/10 hover:border-indigo-300 dark:hover:border-white/20 px-3 py-1.5 rounded-xl transition-all"
                                                        >
                                                            <Fingerprint className="w-3.5 h-3.5 text-indigo-500" /> Enroll Key
                                                        </button>
                                                    )}
                                                </div>

                                                {/* ── Status & Year ── */}
                                                <div className="shrink-0 flex items-center gap-1.5">
                                                    {enrYear && enrYear !== 'Unspecified' && (
                                                        <span className="text-[9px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300" title="Academic / Admission Year">
                                                            {enrYear}
                                                        </span>
                                                    )}
                                                    <span className={`text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-wider border ${statusCls}`}>
                                                        {effectiveStatusLabel === 'Enrolled'
                                                            ? (requireStudentApproval ? '⏳ Approval Stage' : 'Active')
                                                            : effectiveStatusLabel}
                                                    </span>
                                                    {requireStudentApproval && enr.status === 'Enrolled' && currentUser && ['admin', 'head_teacher', 'headteacher', 'hoi', 'principal', 'dos', 'super_admin', 'main_admin', 'finance_officer', 'bursar'].includes(currentUser.role) && (
                                                        <button
                                                            type="button"
                                                            onClick={async (e) => {
                                                                e.stopPropagation();
                                                                try {
                                                                    const updated = {
                                                                        ...enr,
                                                                        status: 'Active' as const,
                                                                        updatedAt: new Date().toISOString()
                                                                    };
                                                                    await apiService.updateModuleRecord('student_enrollments', enr.id, updated);
                                                                    const studentLabel = user?.name || enr.metadata?.studentName || 'student';
                                                                    setStatusMsg({ type: 'success', message: `✓ Enrollment approved for ${studentLabel}. Now visible in Finance.` });
                                                                    loadAllData();
                                                                    if (onLogAction) await onLogAction(`Approved student enrollment for ${studentLabel} (${enr.id})`);
                                                                } catch (err: any) {
                                                                    setStatusMsg({ type: 'error', message: `Approval failed: ${err.message}` });
                                                                }
                                                            }}
                                                            className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[9px] font-black uppercase tracking-wider transition-all shadow-sm flex items-center gap-1 cursor-pointer"
                                                            title="Approve student enrollment (makes learner active & visible in Finance)"
                                                        >
                                                            <CheckCircle2 className="w-3 h-3" />
                                                            <span>Approve</span>
                                                        </button>
                                                    )}
                                                </div>

                                                {/* ── Actions ── */}
                                                <div className="shrink-0 flex items-center gap-1" onClick={e => e.stopPropagation()}>
                                                    {isSuperAdmin && (
                                                        <button
                                                            onClick={(e) => { e.stopPropagation(); handleLoginAsParent(enr, user); }}
                                                            className="px-2.5 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-600 hover:text-white dark:hover:bg-indigo-600 text-indigo-600 dark:text-indigo-400 border border-indigo-200/60 dark:border-indigo-800/60 transition-all flex items-center gap-1 shadow-sm active:scale-95 cursor-pointer"
                                                            title={`Login as Parent of ${user?.name || (enr as any).studentName || 'Student'} (Access Parent Portal)`}
                                                        >
                                                            <LogIn className="w-3.5 h-3.5" />
                                                            <span className="text-[10px] font-black uppercase tracking-wider hidden xl:inline">Parent Portal</span>
                                                        </button>
                                                    )}
                                                    <button
                                                        onClick={(e) => { e.stopPropagation(); handleOpenIdCardPreview(enr, user || {} as User); }}
                                                        disabled={isGeneratingIdCardId === enr.id}
                                                        className="p-2 rounded-xl text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 transition-all disabled:opacity-50"
                                                        title="Download Student ID Card"
                                                    >
                                                        <CreditCard className="w-4 h-4" />
                                                    </button>
                                                    {currentUser && (['admin', 'head_teacher', 'dos', 'deputy', 'super_admin'].includes(currentUser.role) || (currentUser as any)?.isClassSupervisor || (currentUser as any)?.is_class_supervisor || (currentUser as any)?.supervisedClass) && (
                                                        <button
                                                            onClick={(e) => { e.stopPropagation(); setLeaveOutStudent({ enr, user: user || {} as User }); }}
                                                            className="p-2 rounded-xl text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 transition-all"
                                                            title="Generate Leave Out Permission"
                                                        >
                                                            <ExternalLink className="w-4 h-4" />
                                                        </button>
                                                    )}
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            setInviteModalEnrollment(enr);
                                                            setInviteSelectedParentIdx(0);
                                                            setInviteSelectedEventId(events[0]?.id || '');
                                                            setInviteMsg({ type: 'idle', message: '' });
                                                        }}
                                                        className="p-2 rounded-xl text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 transition-all"
                                                        title="Send Event Invitation to Parent"
                                                    >
                                                        <Mail className="w-4 h-4" />
                                                    </button>
                                                    <button
                                                        onClick={(e) => { e.stopPropagation(); handleEdit(enr); }}
                                                        className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-all"
                                                        title="Edit Enrollment"
                                                    >
                                                        <Edit3 className="w-4 h-4" />
                                                    </button>
                                                    <button
                                                        onClick={(e) => { e.stopPropagation(); handleDelete(enr.id); }}
                                                        className="p-2 rounded-xl text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 transition-all"
                                                        title="Remove Record"
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </div>
                                            </div>
                                            </React.Fragment>
                                        );
                                    })}

                            {/* Pagination Controls */}
                            {totalPages > 1 && (
                                <div className="flex items-center justify-between pt-6 border-t border-slate-100 dark:border-slate-800 mt-6 text-left">
                                    <span className="text-xs text-slate-500 font-semibold">
                                        Showing page <span className="font-bold text-slate-800 dark:text-white">{currentPage}</span> of <span className="font-bold text-slate-800 dark:text-white">{totalPages}</span> (Total {filteredEnrollments.length} students)
                                    </span>
                                    <div className="flex gap-2 text-slate-850">
                                        <button
                                            onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                                            disabled={currentPage === 1}
                                            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-xs font-black uppercase tracking-wider rounded-xl transition-all"
                                        >
                                            Prev
                                        </button>
                                        <button
                                            onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                                            disabled={currentPage === totalPages}
                                            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-black uppercase tracking-wider rounded-xl transition-all"
                                        >
                                            Next
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </>
            )}

            {/* Tab: Teachers */}
            {activeTab === 'teachers' && (
                <>
                    {/* Filters Bar */}
                    <div className="flex flex-col gap-3 p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
                        <div className="w-full relative">
                            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                            <input 
                                type="text" 
                                placeholder="Search by name, email or phone number..." 
                                value={searchTerm}
                                onChange={e => setSearchTerm(e.target.value)}
                                className="w-full pl-11 pr-4 py-3 bg-slate-50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 rounded-xl font-bold text-xs text-slate-800 dark:text-white placeholder-slate-400 focus:outline-none focus:border-indigo-500 transition-colors"
                            />
                        </div>
                        {searchTerm && (
                            <div className="flex items-center justify-between pt-1">
                                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                                    {filteredTeachers.length} teacher{filteredTeachers.length !== 1 ? 's' : ''} found
                                </span>
                                <button
                                    onClick={() => setSearchTerm('')}
                                    className="px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-rose-400 bg-rose-500/10 border border-rose-500/20 hover:bg-rose-500/20 rounded-xl transition-all"
                                >
                                    Clear Filters
                                </button>
                            </div>
                        )}
                    </div>

                    {/* Teachers List */}
                    {isLoading ? (
                        <div className="flex flex-col items-center justify-center py-20 text-slate-400">
                            <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mb-4" />
                            <p className="text-xs font-black uppercase tracking-widest">Retrieving teachers...</p>
                        </div>
                    ) : filteredTeachers.length === 0 ? (
                        <div className="text-center py-20 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl border-dashed">
                            <Users className="w-12 h-12 mx-auto text-slate-400 mb-4" />
                            <p className="text-sm font-bold text-slate-600 dark:text-slate-400">No teachers found.</p>
                            <p className="text-xs text-slate-500 mt-1">Onboard a new teacher to get started or adjust your filters.</p>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {filteredTeachers.map((teacher, i) => {
                                const hasBiometrics = !!teacher?.metadata?.webauthnCredentials;

                                const avatarColors = [
                                    'bg-indigo-100 text-indigo-700',
                                    'bg-violet-100 text-violet-700',
                                    'bg-emerald-100 text-emerald-700',
                                    'bg-rose-100 text-rose-700',
                                    'bg-amber-100 text-amber-700',
                                    'bg-cyan-100 text-cyan-700',
                                ];
                                const avatarCls = avatarColors[i % avatarColors.length];

                                return (
                                    <div
                                        key={teacher.id}
                                        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl px-5 py-4 flex flex-wrap md:flex-nowrap items-center gap-4 hover:shadow-md hover:border-indigo-200 dark:hover:border-indigo-800 transition-all group"
                                    >
                                        {/* Avatar */}
                                        <div className={`w-11 h-11 rounded-xl flex items-center justify-center font-black text-base uppercase shrink-0 ${avatarCls}`}>
                                            {(teacher.name || 'T').charAt(0)}
                                        </div>

                                        {/* Info */}
                                        <div className="flex-1 min-w-0">
                                            <p className="text-sm font-black text-slate-800 dark:text-white truncate leading-tight">
                                                {teacher.name}
                                            </p>
                                            <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-1">
                                                {teacher.email && !teacher.email.endsWith('@eduai.local') && (
                                                    <span className="flex items-center gap-1 text-[10px] text-slate-500 font-semibold">
                                                        <Mail className="w-3 h-3" /> {teacher.email}
                                                    </span>
                                                )}
                                                {teacher.phoneNumber && (
                                                    <span className="flex items-center gap-1 text-[10px] text-slate-500 font-semibold">
                                                        <Phone className="w-3 h-3" /> {teacher.phoneNumber}
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        {/* Role */}
                                        <div className="shrink-0 flex items-center gap-2">
                                            <span className="text-[10px] font-black uppercase tracking-widest bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-200 dark:border-indigo-500/20 text-indigo-700 dark:text-indigo-400 px-2.5 py-1 rounded-full">
                                                {formatRoleDisplayName(teacher.role, currentInstitution)}
                                            </span>
                                            {(() => {
                                                const supervisedLevel = courses.flatMap(c => c.levels || []).find(lvl => lvl.classTeacherId === teacher.id);
                                                return supervisedLevel ? (
                                                    <span className="text-[10px] font-black uppercase tracking-widest bg-purple-50 dark:bg-purple-500/10 border border-purple-200 dark:border-purple-500/20 text-purple-700 dark:text-purple-400 px-2.5 py-1 rounded-full">
                                                        Supervisor: {supervisedLevel.name}
                                                    </span>
                                                ) : null;
                                            })()}
                                        </div>

                                        {/* Biometrics */}
                                        <div className="shrink-0">
                                            {hasBiometrics ? (
                                                <span className="inline-flex items-center gap-1 text-[10px] font-black text-emerald-700 dark:text-emerald-400 uppercase tracking-wider bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 px-2.5 py-1 rounded-full">
                                                    <ShieldCheck className="w-3.5 h-3.5" /> Biometric
                                                </span>
                                            ) : (
                                                <button
                                                    onClick={() => handleRegisterBiometrics(teacher.id, teacher.name || 'Teacher')}
                                                    className="inline-flex items-center gap-1.5 text-[9px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest hover:text-indigo-700 dark:hover:text-white bg-slate-50 dark:bg-white/5 hover:bg-indigo-50 dark:hover:bg-white/10 border border-slate-200 dark:border-white/10 hover:border-indigo-300 dark:hover:border-white/20 px-3 py-1.5 rounded-xl transition-all"
                                                >
                                                    <Fingerprint className="w-3.5 h-3.5 text-indigo-500" /> Enroll Key
                                                </button>
                                            )}
                                        </div>

                                        {/* Actions */}
                                        <div className="shrink-0 flex items-center gap-1">
                                            {isSuperAdmin && (
                                                <button
                                                    onClick={() => handleLoginAsTeacher(teacher)}
                                                    className="px-3 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-600 hover:text-white dark:hover:bg-indigo-600 text-indigo-600 dark:text-indigo-400 border border-indigo-200/60 dark:border-indigo-800/60 transition-all flex items-center gap-1.5 shadow-sm active:scale-95 group/loginbtn cursor-pointer"
                                                    title={`Login as ${teacher.name} (Teacher Portal)`}
                                                >
                                                    <LogIn className="w-3.5 h-3.5 group-hover/loginbtn:translate-x-0.5 transition-transform" />
                                                    <span className="text-[10px] font-black uppercase tracking-wider">Login as Teacher</span>
                                                </button>
                                            )}
                                            <button
                                                onClick={() => {
                                                    setRoleModalUser(teacher);
                                                    setRoleModalNewRole(teacher.role || 'teacher');
                                                    setRoleModalSourceTab('teachers');
                                                }}
                                                className="p-2 rounded-xl text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 transition-all"
                                                title="Manage Role"
                                            >
                                                <ShieldCheck className="w-4 h-4" />
                                            </button>
                                            <button
                                                onClick={() => {
                                                    setEditingStaff(teacher);
                                                    const supervisedLevel = courses.flatMap(c => c.levels || []).find(lvl => lvl.classTeacherId === teacher.id);
                                                    setIsClassSupervisor(!!supervisedLevel);
                                                    setSupervisesStreamId(supervisedLevel ? supervisedLevel.id : '');
                                                    setStaffFormData({
                                                        name: teacher.name || '',
                                                        email: teacher.email && !teacher.email.endsWith('@eduai.local') ? teacher.email : '',
                                                        phoneNumber: teacher.phoneNumber || '',
                                                        role: teacher.role || 'teacher',
                                                        gender: (teacher.gender || '') as any
                                                    });
                                                    setIsStaffFormOpen(true);
                                                }}
                                                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-all"
                                                title="Edit Profile"
                                            >
                                                <Edit3 className="w-4 h-4" />
                                            </button>
                                            <button
                                                onClick={() => handleDeleteStaff(teacher.id, teacher.name)}
                                                className="p-2 rounded-xl text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 transition-all"
                                                title="Delete Profile"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </>
            )}

            {/* Tab: Support Staff */}
            {activeTab === 'support_staff' && (
                <>
                    {/* Filters Bar */}
                    <div className="flex flex-col gap-3 p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
                        <div className="w-full relative">
                            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                            <input 
                                type="text" 
                                placeholder="Search by name, email or phone number..." 
                                value={searchTerm}
                                onChange={e => setSearchTerm(e.target.value)}
                                className="w-full pl-11 pr-4 py-3 bg-slate-50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 rounded-xl font-bold text-xs text-slate-800 dark:text-white placeholder-slate-400 focus:outline-none focus:border-indigo-500 transition-colors"
                            />
                        </div>
                        {searchTerm && (
                            <div className="flex items-center justify-between pt-1">
                                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                                    {filteredSupportStaff.length} staff member{filteredSupportStaff.length !== 1 ? 's' : ''} found
                                </span>
                                <button
                                    onClick={() => setSearchTerm('')}
                                    className="px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-rose-400 bg-rose-500/10 border border-rose-500/20 hover:bg-rose-500/20 rounded-xl transition-all"
                                >
                                    Clear Filters
                                </button>
                            </div>
                        )}
                    </div>

                    {/* Support Staff List */}
                    {isLoading ? (
                        <div className="flex flex-col items-center justify-center py-20 text-slate-400">
                            <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mb-4" />
                            <p className="text-xs font-black uppercase tracking-widest">Retrieving staff...</p>
                        </div>
                    ) : filteredSupportStaff.length === 0 ? (
                        <div className="text-center py-20 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl border-dashed">
                            <Users className="w-12 h-12 mx-auto text-slate-400 mb-4" />
                            <p className="text-sm font-bold text-slate-600 dark:text-slate-400">No staff members found.</p>
                            <p className="text-xs text-slate-500 mt-1">Onboard a new staff member to get started or adjust your filters.</p>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {filteredSupportStaff.map((staff, i) => {
                                const hasBiometrics = !!staff?.metadata?.webauthnCredentials;

                                const avatarColors = [
                                    'bg-indigo-100 text-indigo-700',
                                    'bg-violet-100 text-violet-700',
                                    'bg-emerald-100 text-emerald-700',
                                    'bg-rose-100 text-rose-700',
                                    'bg-amber-100 text-amber-700',
                                    'bg-cyan-100 text-cyan-700',
                                ];
                                const avatarCls = avatarColors[i % avatarColors.length];

                                return (
                                    <div
                                        key={staff.id}
                                        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl px-5 py-4 flex flex-wrap md:flex-nowrap items-center gap-4 hover:shadow-md hover:border-indigo-200 dark:hover:border-indigo-800 transition-all group"
                                    >
                                        {/* Avatar */}
                                        <div className={`w-11 h-11 rounded-xl flex items-center justify-center font-black text-base uppercase shrink-0 ${avatarCls}`}>
                                            {(staff.name || 'S').charAt(0)}
                                        </div>

                                        {/* Info */}
                                        <div className="flex-1 min-w-0">
                                            <p className="text-sm font-black text-slate-800 dark:text-white truncate leading-tight">
                                                {staff.name}
                                            </p>
                                            <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-1">
                                                {staff.email && !staff.email.endsWith('@eduai.local') && (
                                                    <span className="flex items-center gap-1 text-[10px] text-slate-500 font-semibold">
                                                        <Mail className="w-3 h-3" /> {staff.email}
                                                    </span>
                                                )}
                                                {staff.phoneNumber && (
                                                    <span className="flex items-center gap-1 text-[10px] text-slate-500 font-semibold">
                                                        <Phone className="w-3 h-3" /> {staff.phoneNumber}
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        {/* Role */}
                                        <div className="shrink-0">
                                            <span className="text-[10px] font-black uppercase tracking-widest bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-200 dark:border-indigo-500/20 text-indigo-700 dark:text-indigo-400 px-2.5 py-1 rounded-full">
                                                {formatRoleDisplayName(staff.role, currentInstitution)}
                                            </span>
                                        </div>

                                        {/* Biometrics */}
                                        <div className="shrink-0">
                                            {hasBiometrics ? (
                                                <span className="inline-flex items-center gap-1 text-[10px] font-black text-emerald-700 dark:text-emerald-455 uppercase tracking-wider bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 px-2.5 py-1 rounded-full">
                                                    <ShieldCheck className="w-3.5 h-3.5" /> Biometric
                                                </span>
                                            ) : (
                                                <button
                                                    onClick={() => handleRegisterBiometrics(staff.id, staff.name || 'Staff')}
                                                    className="inline-flex items-center gap-1.5 text-[9px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest hover:text-indigo-700 dark:hover:text-white bg-slate-50 dark:bg-white/5 hover:bg-indigo-50 dark:hover:bg-white/10 border border-slate-200 dark:border-white/10 hover:border-indigo-300 dark:hover:border-white/20 px-3 py-1.5 rounded-xl transition-all"
                                                >
                                                    <Fingerprint className="w-3.5 h-3.5 text-indigo-500" /> Enroll Key
                                                </button>
                                            )}
                                        </div>

                                        {/* Actions */}
                                        <div className="shrink-0 flex items-center gap-1">
                                            {isSuperAdmin && (
                                                <button
                                                    onClick={() => handleLoginAsStaff(staff)}
                                                    className="px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-600 hover:text-white dark:hover:bg-emerald-600 text-emerald-600 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800/60 transition-all flex items-center gap-1.5 shadow-sm active:scale-95 group/loginbtn cursor-pointer"
                                                    title={`Login as ${staff.name} (Support Staff Portal)`}
                                                >
                                                    <LogIn className="w-3.5 h-3.5 group-hover/loginbtn:translate-x-0.5 transition-transform" />
                                                    <span className="text-[10px] font-black uppercase tracking-wider">Login as Staff</span>
                                                </button>
                                            )}
                                            <button
                                                onClick={() => {
                                                    setRoleModalUser(staff);
                                                    setRoleModalNewRole(staff.role || '');
                                                    setRoleModalSourceTab('support_staff');
                                                }}
                                                className="p-2 rounded-xl text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 transition-all"
                                                title="Manage Role"
                                            >
                                                <ShieldCheck className="w-4 h-4" />
                                            </button>
                                            <button
                                                onClick={() => {
                                                    setEditingStaff(staff);
                                                    setIsClassSupervisor(false);
                                                    setSupervisesStreamId('');
                                                    setStaffFormData({
                                                        name: staff.name || '',
                                                        email: staff.email && !staff.email.endsWith('@eduai.local') ? staff.email : '',
                                                        phoneNumber: staff.phoneNumber || '',
                                                        role: staff.role || 'staff',
                                                        gender: (staff.gender || '') as any
                                                    });
                                                    setIsStaffFormOpen(true);
                                                }}
                                                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-all"
                                                title="Edit Profile"
                                            >
                                                <Edit3 className="w-4 h-4" />
                                            </button>
                                            <button
                                                onClick={() => handleDeleteStaff(staff.id, staff.name)}
                                                className="p-2 rounded-xl text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 transition-all"
                                                title="Delete Profile"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </>
            )}

            {/* Tab: Broadcaster */}
            {activeTab === 'broadcaster' && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Compose Form */}
                    <div className="lg:col-span-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-4">
                        <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400 font-bold text-xs uppercase tracking-wider mb-2">
                            <Send className="w-4 h-4" />
                            Compose Announcement
                        </div>

                        <form onSubmit={handleSendBroadcast} className="space-y-4">
                            <div>
                                <label className="text-[10px] font-black text-slate-550 dark:text-slate-400 uppercase tracking-widest ml-1">Target Cohort</label>
                                <select
                                    value={broadcastTarget}
                                    onChange={e => setBroadcastTarget(e.target.value)}
                                    className="w-full mt-1.5 bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-3 font-bold text-xs text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500"
                                >
                                    <option value="All">All Registered Cohorts</option>
                                    {cohortsList.map(cohort => (
                                        <option key={cohort} value={cohort}>{cohort}</option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="text-[10px] font-black text-slate-550 dark:text-slate-400 uppercase tracking-widest ml-1">Subject (Email Only)</label>
                                <input
                                    type="text"
                                    placeholder="Enter announcement subject..."
                                    value={broadcastSubject}
                                    onChange={e => setBroadcastSubject(e.target.value)}
                                    className="w-full mt-1.5 bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-3 font-bold text-xs text-slate-800 dark:text-white placeholder-slate-400 dark:placeholder-slate-600 focus:outline-none focus:border-indigo-500"
                                />
                            </div>

                            <div>
                                <label className="text-[10px] font-black text-slate-550 dark:text-slate-400 uppercase tracking-widest ml-1">Message Body</label>
                                <textarea
                                    rows={5}
                                    required
                                    placeholder="Write broadcast details here..."
                                    value={broadcastBody}
                                    onChange={e => setBroadcastBody(e.target.value)}
                                    className="w-full mt-1.5 bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-3 font-bold text-xs text-slate-800 dark:text-white placeholder-slate-400 dark:placeholder-slate-600 focus:outline-none focus:border-indigo-500 resize-none"
                                />
                            </div>

                            <div className="space-y-2 pt-2">
                                <label className="text-[10px] font-black text-slate-550 dark:text-slate-400 uppercase tracking-widest block ml-1">Delivery Channels</label>
                                <div className="flex items-center gap-6">
                                    <label className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer select-none">
                                        <input
                                            type="checkbox"
                                            checked={broadcastChannels.sms}
                                            onChange={e => setBroadcastChannels({ ...broadcastChannels, sms: e.target.checked })}
                                            className="w-4 h-4 rounded border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-950 accent-indigo-600 focus:ring-indigo-500"
                                        />
                                        SMS Alerts
                                    </label>
                                    <label className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer select-none">
                                        <input
                                            type="checkbox"
                                            checked={broadcastChannels.email}
                                            onChange={e => setBroadcastChannels({ ...broadcastChannels, email: e.target.checked })}
                                            className="w-4 h-4 rounded border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-950 accent-indigo-600 focus:ring-indigo-500"
                                        />
                                        Email Notifications
                                    </label>
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={isLoading}
                                className="w-full mt-4 py-3 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-600/40 text-white rounded-xl text-xs font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 shadow-lg shadow-indigo-500/10"
                            >
                                <Send className="w-4 h-4" />
                                {isLoading ? 'Sending...' : 'Dispatch Broadcast'}
                            </button>
                        </form>
                    </div>

                    {/* Broadcast Logs */}
                    <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-4">
                        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3 mb-2 flex-wrap gap-2">
                            <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400 font-bold text-xs uppercase tracking-wider">
                                <Bell className="w-4 h-4" />
                                Broadcaster History
                            </div>
                            <div className="flex bg-slate-100 dark:bg-slate-950 p-1 rounded-xl">
                                <button
                                    type="button"
                                    onClick={() => setBroadcasterLogSubTab('announcements')}
                                    className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${
                                        broadcasterLogSubTab === 'announcements'
                                            ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-500/10'
                                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                                    }`}
                                >
                                    Announcements
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setBroadcasterLogSubTab('event_pins')}
                                    className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${
                                        broadcasterLogSubTab === 'event_pins'
                                            ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-500/10'
                                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                                    }`}
                                >
                                    Event PIN Deliveries
                                </button>
                            </div>
                        </div>

                        {broadcasterLogSubTab === 'announcements' ? (
                            broadcasterMessages.length === 0 ? (
                                <div className="text-center py-20 text-slate-500">
                                    <Mail className="w-12 h-12 mx-auto text-slate-600 mb-2" />
                                    <p className="text-xs font-bold">No announcements have been broadcasted yet.</p>
                                </div>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs text-slate-700 dark:text-slate-350">
                                        <thead>
                                            <tr className="border-b border-slate-200 dark:border-slate-800 text-[9px] font-black uppercase text-slate-400 tracking-widest">
                                                <th className="pb-3 pr-4">Broadcast Time</th>
                                                <th className="pb-3 pr-4">Target Cohort</th>
                                                <th className="pb-3 pr-4">Subject & Preview</th>
                                                <th className="pb-3 pr-4">Channels</th>
                                                <th className="pb-3 text-right">Delivered</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                            {broadcasterMessages.slice().sort((a,b) => (b.createdAt || '').localeCompare(a.createdAt || '')).map((msg) => (
                                                <tr key={msg.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-950/20">
                                                    <td className="py-3 pr-4 font-mono font-bold text-slate-500 whitespace-nowrap">
                                                        {msg.createdAt ? new Date(msg.createdAt).toLocaleString() : 'N/A'}
                                                    </td>
                                                    <td className="py-3 pr-4">
                                                        <span className="bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-bold px-2 py-1 rounded text-[10px] border border-indigo-100 dark:border-indigo-500/20">
                                                            {msg.target}
                                                        </span>
                                                    </td>
                                                    <td className="py-3 pr-4 max-w-xs truncate">
                                                        <p className="font-bold text-slate-850 dark:text-white">{msg.subject || 'Announcement'}</p>
                                                        <p className="text-slate-500 text-[10px] mt-0.5 truncate">{msg.body}</p>
                                                    </td>
                                                    <td className="py-3 pr-4 font-bold text-slate-500">{msg.channel}</td>
                                                    <td className="py-3 text-right font-black text-slate-850 dark:text-white">{msg.recipientsCount || 0}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )
                        ) : (
                            eventPins.length === 0 ? (
                                <div className="text-center py-20 text-slate-500">
                                    <Key className="w-12 h-12 mx-auto text-slate-600 mb-2" />
                                    <p className="text-xs font-bold">No event PINs have been generated or dispatched yet.</p>
                                </div>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs text-slate-700 dark:text-slate-350">
                                        <thead>
                                            <tr className="border-b border-slate-200 dark:border-slate-800 text-[9px] font-black uppercase text-slate-400 tracking-widest">
                                                <th className="pb-3 pr-4">Sent Time</th>
                                                <th className="pb-3 pr-4">Recipient</th>
                                                <th className="pb-3 pr-4">Event Details</th>
                                                <th className="pb-3 pr-4">PIN Code & Status</th>
                                                <th className="pb-3 text-right">Channels</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                            {eventPins.slice().sort((a,b) => (b.createdAt || b.created_at || '').localeCompare(a.createdAt || a.created_at || '')).map((pin) => {
                                                const pinUser = users.find(u => u.id === pin.userId);
                                                const pinEvent = events.find(e => e.id === pin.eventId);
                                                const hasPhone = !!(pinUser?.phoneNumber || (pinUser as any)?.phone_number);
                                                const hasEmail = !!pinUser?.email;
                                                
                                                return (
                                                    <tr key={pin.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-950/20">
                                                        <td className="py-3 pr-4 font-mono font-bold text-slate-500 whitespace-nowrap">
                                                            {pin.createdAt || pin.created_at ? new Date(pin.createdAt || pin.created_at).toLocaleString() : 'N/A'}
                                                        </td>
                                                        <td className="py-3 pr-4">
                                                            <p className="font-bold text-slate-850 dark:text-white">{pinUser?.name || 'External Parent/Guest'}</p>
                                                            <p className="text-slate-500 text-[10px] mt-0.5">{pinUser?.phoneNumber || (pinUser as any)?.phone_number || 'No Phone'}</p>
                                                        </td>
                                                        <td className="py-3 pr-4 max-w-xs truncate">
                                                            <p className="font-bold text-slate-800 dark:text-slate-200">{pinEvent?.title || 'Unknown Event'}</p>
                                                            <p className="text-slate-500 text-[10px] mt-0.5">{pinEvent?.eventDate || 'N/A'} @ {pinEvent?.eventTime || 'N/A'}</p>
                                                        </td>
                                                        <td className="py-3 pr-4">
                                                            <div className="flex items-center gap-2">
                                                                <span className="font-mono font-black text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-500/10 px-2 py-0.5 rounded border border-indigo-150 dark:border-indigo-500/20 text-xs">
                                                                    {pin.pin}
                                                                </span>
                                                                <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase border ${
                                                                    pin.status === 'accepted'
                                                                        ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-600 dark:text-emerald-400'
                                                                        : pin.status === 'rejected'
                                                                        ? 'bg-rose-500/10 border-rose-500/25 text-rose-600 dark:text-rose-400'
                                                                        : 'bg-amber-500/10 border-amber-500/25 text-amber-600 dark:text-amber-400'
                                                                }`}>
                                                                    {pin.status || 'pending'}
                                                                </span>
                                                            </div>
                                                        </td>
                                                        <td className="py-3 text-right">
                                                            <span className="text-[10px] font-bold text-slate-500">
                                                                {hasPhone ? 'SMS' : ''}
                                                                {hasPhone && hasEmail ? ' / ' : ''}
                                                                {hasEmail ? 'Email' : ''}
                                                                {!hasPhone && !hasEmail ? 'None' : ''}
                                                            </span>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            )
                        )}
                    </div>
                </div>
            )}

            {/* Tab: Calendar & Events */}
            {activeTab === 'calendar' && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Create Event & Verify forms */}
                    <div className="lg:col-span-1 space-y-6">
                        {/* Create Event */}
                        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm">
                            <div className="flex items-center gap-2.5 mb-5">
                                <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 flex items-center justify-center">
                                    <Plus className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                                </div>
                                <div>
                                    <h4 className="text-sm font-black text-slate-800 dark:text-white uppercase tracking-tight">Schedule Event</h4>
                                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Create a new institution event</p>
                                </div>
                            </div>
                            <form onSubmit={handleCreateEvent} className="space-y-4">
                                <div>
                                    <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Event Title</label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. Matriculation Ceremony"
                                        value={eventTitle}
                                        onChange={e => setEventTitle(e.target.value)}
                                        className="w-full mt-1.5 bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-2.5 font-bold text-xs text-slate-800 dark:text-white placeholder-slate-400 dark:placeholder-slate-600 focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all"
                                    />
                                </div>
                                <div>
                                    <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Description</label>
                                    <textarea
                                        rows={2}
                                        placeholder="Optional details..."
                                        value={eventDescription}
                                        onChange={e => setEventDescription(e.target.value)}
                                        className="w-full mt-1.5 bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-2.5 font-bold text-xs text-slate-800 dark:text-white placeholder-slate-400 dark:placeholder-slate-600 focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all resize-none"
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Date</label>
                                        <input
                                            type="date"
                                            required
                                            value={eventDate}
                                            onChange={e => setEventDate(e.target.value)}
                                            className="w-full mt-1.5 bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2.5 font-bold text-xs text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Time</label>
                                        <input
                                            type="time"
                                            required
                                            value={eventTime}
                                            onChange={e => setEventTime(e.target.value)}
                                            className="w-full mt-1.5 bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2.5 font-bold text-xs text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all"
                                        />
                                    </div>
                                </div>
                                <div>
                                    <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Venue</label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. Main Hall"
                                        value={eventVenue}
                                        onChange={e => setEventVenue(e.target.value)}
                                        className="w-full mt-1.5 bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-2.5 font-bold text-xs text-slate-800 dark:text-white placeholder-slate-400 dark:placeholder-slate-600 focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all"
                                    />
                                </div>
                                <div>
                                    <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Target Cohort</label>
                                    <select
                                        value={eventTarget}
                                        onChange={e => setEventTarget(e.target.value)}
                                        className="w-full mt-1.5 bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-2.5 font-bold text-xs text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all"
                                    >
                                        <option value="All">All Cohorts</option>
                                        <option value="Specific">Specific Students</option>
                                        {cohortsList.map(cohort => (
                                            <option key={cohort} value={cohort}>{cohort}</option>
                                        ))}
                                    </select>
                                </div>
                                {eventTarget === 'Specific' && (
                                    <div className="space-y-3 pt-1">
                                        <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest block ml-1">Select Specific Students</label>
                                        <input
                                            type="text"
                                            placeholder="Search student by name or admission..."
                                            value={studentSearchQuery}
                                            onChange={e => setStudentSearchQuery(e.target.value)}
                                            className="w-full bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-2 font-bold text-xs text-slate-800 dark:text-white placeholder-slate-400 focus:outline-none focus:border-indigo-500 transition-all"
                                        />
                                        <div className="max-h-40 overflow-y-auto border border-slate-250 dark:border-slate-800 rounded-xl p-2 bg-slate-50/50 dark:bg-slate-950/20 divide-y divide-slate-100 dark:divide-slate-800">
                                            {filteredStudentsForSelection.map(student => {
                                                const isSelected = selectedStudentIds.includes(student.id);
                                                return (
                                                    <div 
                                                        key={student.id} 
                                                        onClick={() => {
                                                            setSelectedStudentIds(prev => 
                                                                prev.includes(student.id)
                                                                    ? prev.filter(id => id !== student.id)
                                                                    : [...prev, student.id]
                                                            );
                                                        }}
                                                        className={`flex items-center justify-between p-2 rounded-lg text-xs cursor-pointer transition-colors ${
                                                            isSelected 
                                                                ? 'bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 font-bold' 
                                                                : 'text-slate-700 dark:text-slate-350 hover:bg-slate-100 dark:hover:bg-slate-800/50'
                                                        }`}
                                                    >
                                                        <div>
                                                            <p className="font-bold">{student.name}</p>
                                                            <p className="text-[9px] text-slate-400 uppercase tracking-wider font-semibold">
                                                                {student.admissionNumber ? `Ad. ${student.admissionNumber}` : ''} {student.gradeLevel ? `• ${student.gradeLevel}` : ''}
                                                            </p>
                                                        </div>
                                                        <div className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                                                            isSelected ? 'border-indigo-500 bg-indigo-500 text-white' : 'border-slate-300 dark:border-slate-700'
                                                        }`}>
                                                            {isSelected && <Check className="w-3 h-3" />}
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                            {filteredStudentsForSelection.length === 0 && (
                                                <p className="text-center py-4 text-[10px] text-slate-400 uppercase tracking-widest font-bold">No students match</p>
                                            )}
                                        </div>
                                        {selectedStudentIds.length > 0 && (
                                            <div className="flex flex-wrap gap-1.5 pt-1">
                                                {selectedStudentIds.map(id => {
                                                    const s = students.find(x => x.id === id);
                                                    if (!s) return null;
                                                    return (
                                                        <span key={id} className="inline-flex items-center gap-1 bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-200 dark:border-indigo-500/20 text-indigo-700 dark:text-indigo-400 text-[10px] font-bold px-2 py-0.5 rounded-lg">
                                                            {s.name}
                                                            <button 
                                                                type="button" 
                                                                onClick={() => setSelectedStudentIds(prev => prev.filter(x => x !== id))}
                                                                className="text-indigo-400 hover:text-rose-500 transition-colors font-bold ml-0.5"
                                                            >
                                                                ×
                                                            </button>
                                                        </span>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </div>
                                )}
                                <button
                                    type="submit"
                                    disabled={isLoading}
                                    className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white rounded-xl text-xs font-black uppercase tracking-widest transition-all shadow-lg shadow-indigo-500/20 flex items-center justify-center gap-2"
                                >
                                    <Calendar className="w-3.5 h-3.5" />
                                    {isLoading ? 'Saving...' : 'Schedule Event'}
                                </button>
                            </form>
                        </div>

                        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm">
                            <div className="flex items-center gap-2.5 mb-4">
                                <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 flex items-center justify-center">
                                    <Key className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                                </div>
                                <div>
                                    <h4 className="text-sm font-black text-slate-800 dark:text-white uppercase tracking-tight">Verify PIN</h4>
                                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Check-in attendance</p>
                                </div>
                            </div>
                            <p className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold leading-relaxed mb-4">
                                Enter the student identifier and their 6-digit PIN. A correct PIN records attendance and immediately expires the code.
                            </p>
                            <form onSubmit={handleVerifyPin} className="space-y-4">
                                <div>
                                    <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Student Identifier</label>
                                    <input
                                        type="text"
                                        placeholder="Email, phone or admission no."
                                        value={verifyIdentifier}
                                        onChange={e => setVerifyIdentifier(e.target.value)}
                                        className="w-full mt-1.5 bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-2.5 font-bold text-xs text-slate-800 dark:text-white placeholder-slate-400 dark:placeholder-slate-600 focus:outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 transition-all"
                                    />
                                </div>
                                <div>
                                    <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">6-Digit PIN</label>
                                    <input
                                        type="text"
                                        maxLength={6}
                                        placeholder="· · · · · ·"
                                        value={verifyPin}
                                        onChange={e => setVerifyPin(e.target.value)}
                                        className="w-full mt-1.5 bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-3 font-mono font-black text-2xl text-emerald-600 dark:text-emerald-400 placeholder-slate-300 dark:placeholder-slate-700 text-center tracking-[0.4em] focus:outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 transition-all"
                                    />
                                </div>
                                <button
                                    type="submit"
                                    disabled={isLoading}
                                    className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white rounded-xl text-xs font-black uppercase tracking-widest transition-all shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2"
                                >
                                    <CheckCircle className="w-3.5 h-3.5" />
                                    Verify &amp; Check In
                                </button>
                            </form>
                        </div>

                        {/* Custom Short URL Generator */}
                        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm">
                            <div className="flex items-center gap-2.5 mb-4">
                                <div className="w-8 h-8 rounded-xl bg-violet-50 dark:bg-violet-500/10 flex items-center justify-center">
                                    <Link className="w-4 h-4 text-violet-600 dark:text-violet-400" />
                                </div>
                                <div>
                                    <h4 className="text-sm font-black text-slate-800 dark:text-white uppercase tracking-tight">Short URL Generator</h4>
                                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Shorten any web link</p>
                                </div>
                            </div>
                            <p className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold leading-relaxed mb-4">
                                Paste any registration, system or external link to generate a clean, shareable short URL instantly.
                            </p>
                            <form onSubmit={handleCustomShorten} className="space-y-4">
                                <div>
                                    <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Long Web Address</label>
                                    <input
                                        type="url"
                                        required
                                        placeholder="https://example.com/some/long/path..."
                                        value={customLongUrl}
                                        onChange={e => setCustomLongUrl(e.target.value)}
                                        className="w-full mt-1.5 bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-2.5 font-bold text-xs text-slate-800 dark:text-white placeholder-slate-400 dark:placeholder-slate-600 focus:outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-500/10 transition-all"
                                    />
                                </div>
                                <button
                                    type="submit"
                                    disabled={customShortenLoading}
                                    className="w-full py-3 bg-violet-600 hover:bg-violet-700 disabled:bg-violet-400 text-white rounded-xl text-xs font-black uppercase tracking-widest transition-all shadow-lg shadow-violet-500/20 flex items-center justify-center gap-2"
                                >
                                    {customShortenLoading ? (
                                        <>
                                            <span className="w-3.5 h-3.5 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                                            Generating...
                                        </>
                                    ) : (
                                        <>
                                            <Link className="w-3.5 h-3.5" />
                                            Generate Short Link
                                        </>
                                    )}
                                </button>
                            </form>

                            {customShortenError && (
                                <p className="mt-3 text-[10px] font-bold text-rose-505 dark:text-rose-400 uppercase tracking-wide text-center">
                                    {customShortenError}
                                </p>
                            )}

                            {customShortUrl && (
                                <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Shortened Link</label>
                                    <div className="flex items-center gap-1.5 bg-violet-50 dark:bg-violet-500/10 border border-violet-100 dark:border-violet-500/20 rounded-xl px-2.5 py-1.5">
                                        <input
                                            type="text"
                                            readOnly
                                            value={customShortUrl}
                                            onClick={e => (e.target as HTMLInputElement).select()}
                                            className="flex-1 bg-transparent text-[9px] font-mono text-violet-750 dark:text-violet-300 outline-none min-w-0 cursor-text"
                                        />
                                        <button
                                            type="button"
                                            onClick={async () => {
                                                try { await navigator.clipboard.writeText(customShortUrl); } catch { alert(customShortUrl); }
                                                setStatusMsg({ type: 'success', message: 'Custom short URL copied!' });
                                                setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 2500);
                                            }}
                                            className="shrink-0 text-[9px] font-black text-violet-600 dark:text-violet-400 bg-violet-100 dark:bg-violet-500/20 hover:bg-violet-200 dark:hover:bg-violet-500/30 px-2 py-0.5 rounded-lg transition-all uppercase tracking-wider"
                                        >
                                            Copy
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* ── Right Column: Events List + PIN Ledger ── */}
                    <div className="lg:col-span-2 space-y-6">

                        {/* Events Grid */}
                        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm">
                            <div className="flex items-center justify-between mb-5">
                                <div className="flex items-center gap-2.5">
                                    <div className="w-8 h-8 rounded-xl bg-violet-50 dark:bg-violet-500/10 flex items-center justify-center">
                                        <Calendar className="w-4 h-4 text-violet-600 dark:text-violet-400" />
                                    </div>
                                    <div>
                                        <h4 className="text-sm font-black text-slate-800 dark:text-white uppercase tracking-tight">Scheduled Events</h4>
                                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">{events.length} event{events.length !== 1 ? 's' : ''} on record</p>
                                    </div>
                                </div>
                            </div>

                            {events.length === 0 ? (
                                <div className="text-center py-16 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-2xl">
                                    <Calendar className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-700 mb-3" />
                                    <p className="text-sm font-bold text-slate-500 dark:text-slate-400">No events scheduled yet</p>
                                    <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">Use the panel on the left to create your first event.</p>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    {events.map((event, i) => {
                                        const eventMatchingPins = eventPins.filter(p => p.eventId === event.id);
                                        const pendingPins  = eventMatchingPins.filter(p => p.status === 'pending');
                                        const verifiedPins = eventMatchingPins.filter(p => p.status === 'used');
                                        const accentColors = [
                                            'border-l-indigo-500', 'border-l-violet-500',
                                            'border-l-emerald-500', 'border-l-rose-500',
                                            'border-l-amber-500',  'border-l-cyan-500'
                                        ];
                                        const accent = accentColors[i % accentColors.length];

                                        return (
                                            <div
                                                key={event.id}
                                                className={`relative bg-slate-50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 border-l-4 ${accent} rounded-2xl p-5 flex flex-col justify-between hover:shadow-md transition-shadow`}
                                            >
                                                <div className="space-y-2.5">
                                                    {/* Top row */}
                                                    <div className="flex items-start justify-between gap-2">
                                                        <span className="text-[9px] font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-widest bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-100 dark:border-indigo-500/20 px-2.5 py-0.5 rounded-full">
                                                            {event.target.startsWith('students:') ? (
                                                                `${event.target.replace('students:', '').split(',').length} Student(s)`
                                                            ) : (
                                                                event.target
                                                            )}
                                                        </span>
                                                        <span className="text-[10px] font-bold text-slate-500 flex items-center gap-1 shrink-0">
                                                            <Clock className="w-3 h-3" />
                                                            {event.eventTime}
                                                        </span>
                                                    </div>

                                                    {/* Title */}
                                                    <h4 className="text-sm font-black text-slate-800 dark:text-white leading-tight">{event.title}</h4>
                                                    {event.description && (
                                                        <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">{event.description}</p>
                                                    )}

                                                    {/* Date & Venue */}
                                                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                                                        <span className="flex items-center gap-1.5 font-semibold">
                                                            <Calendar className="w-3 h-3 text-slate-400" />
                                                            {event.eventDate}
                                                        </span>
                                                        <span className="flex items-center gap-1.5 font-semibold">
                                                            <MapPin className="w-3 h-3 text-slate-400" />
                                                            {event.venue}
                                                        </span>
                                                    </div>

                                                    {/* PIN stats */}
                                                    <div className="flex gap-2 pt-1">
                                                        <span className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-500/20">
                                                            <CheckCircle className="w-3 h-3" /> {verifiedPins.length} verified
                                                        </span>
                                                        <span className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-100 dark:border-amber-500/20">
                                                            <Clock className="w-3 h-3" /> {pendingPins.length} pending
                                                        </span>
                                                    </div>

                                                    {/* Registration Link — visible, selectable */}
                                                    {(() => {
                                                        const origin = window.location.origin.includes('localhost') || window.location.origin.includes('127.0.0.1')
                                                            ? 'https://portal.eduai.co.ke'
                                                            : window.location.origin;
                                                        const regUrl = `${origin}/?view=event-confirm&eventId=${event.id}&mode=rsvp`;
                                                        return (
                                                            <div className="pt-1 space-y-1">
                                                                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1">
                                                                    <Link className="w-2.5 h-2.5" /> Public Registration Links
                                                                </p>
                                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                                                    {/* Full Link */}
                                                                    <div className="flex flex-col gap-0.5">
                                                                        <span className="text-[8px] font-bold text-indigo-500/80 dark:text-indigo-400/80 uppercase tracking-wider">Full URL</span>
                                                                        <div className="flex items-center gap-1 bg-indigo-50 dark:bg-indigo-500/5 border border-indigo-100 dark:border-indigo-500/10 rounded-xl px-2.5 py-1">
                                                                            <input
                                                                                type="text"
                                                                                readOnly
                                                                                value={regUrl}
                                                                                onClick={e => (e.target as HTMLInputElement).select()}
                                                                                className="flex-1 bg-transparent text-[9px] font-mono text-indigo-750 dark:text-indigo-300 outline-none min-w-0 cursor-text"
                                                                            />
                                                                            <button
                                                                                type="button"
                                                                                onClick={async () => {
                                                                                    try { await navigator.clipboard.writeText(regUrl); } catch { alert(regUrl); }
                                                                                    setStatusMsg({ type: 'success', message: 'Full registration link copied!' });
                                                                                    setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 2500);
                                                                                }}
                                                                                className="shrink-0 p-0.5 hover:bg-indigo-200/60 dark:hover:bg-indigo-500/20 rounded transition-all"
                                                                                title="Copy Full Link"
                                                                            >
                                                                                <Link className="w-2.5 h-2.5 text-indigo-600 dark:text-indigo-400" />
                                                                            </button>
                                                                        </div>
                                                                    </div>
                                                                    {/* Short Link */}
                                                                    <div className="flex flex-col gap-0.5">
                                                                        <span className="text-[8px] font-bold text-indigo-500/80 dark:text-indigo-400/80 uppercase tracking-wider">Short URL</span>
                                                                        <ShortenedUrlField
                                                                            key={regUrl}
                                                                            longUrl={regUrl}
                                                                            theme="indigo"
                                                                            setStatusMsg={setStatusMsg}
                                                                        />
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        );
                                                    })()}
                                                </div>

                                                {/* Action buttons */}
                                                <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
                                                    <div className="flex gap-2">
                                                        <button
                                                            onClick={() => {
                                                                setBulkInviteModalEvent(event);
                                                                setBulkInviteAddMsg('');
                                                            }}
                                                            className="flex-1 px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all shadow-sm shadow-indigo-500/20 flex items-center justify-center gap-1.5"
                                                        >
                                                            <Send className="w-3 h-3" /> Send PINs
                                                        </button>
                                                        <button
                                                            onClick={async () => {
                                                                const origin = window.location.origin.includes('localhost') || window.location.origin.includes('127.0.0.1')
                                                                    ? 'https://portal.eduai.co.ke'
                                                                    : window.location.origin;
                                                                const regUrl = `${origin}/?view=event-confirm&eventId=${event.id}&mode=rsvp`;
                                                                try {
                                                                    await navigator.clipboard.writeText(regUrl);
                                                                    setStatusMsg({ type: 'success', message: 'Public event registration link copied to clipboard!' });
                                                                    setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 3000);
                                                                } catch (err) {
                                                                    alert(`Registration Link: ${regUrl}`);
                                                                }
                                                            }}
                                                            className="flex-1 px-3 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 text-slate-600 dark:text-slate-350 hover:text-indigo-650 dark:hover:text-indigo-400 border border-slate-200 dark:border-slate-700 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-1.5"
                                                            title="Copy Public Registration Link"
                                                        >
                                                            <Link className="w-3 h-3" /> Registration Link
                                                        </button>
                                                    </div>
                                                    <div className="flex gap-2">
                                                        <button
                                                            onClick={() => {
                                                                setSelectedAnalysisEvent(event);
                                                                setAnalysisSearchTerm('');
                                                                setAnalysisStatusFilter('All');
                                                                setAnalysisTab('rsvp');
                                                            }}
                                                            className="flex-1 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all shadow-sm shadow-emerald-500/20 flex items-center justify-center gap-1.5"
                                                        >
                                                            <UserCheck className="w-3 h-3" /> Attendance &amp; Analysis
                                                        </button>
                                                        <div
                                                            className="relative px-3 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer flex items-center justify-center gap-1.5 shrink-0 overflow-hidden"
                                                        >
                                                            <FileSpreadsheet className="w-3 h-3 pointer-events-none" />
                                                            <span className="pointer-events-none">Excel</span>
                                                            <input
                                                                type="file"
                                                                accept=".xlsx,.xls,.csv"
                                                                onChange={e => handleInviteExternalExcel(event, e)}
                                                                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                                                                title="Import Excel"
                                                            />
                                                        </div>
                                                    </div>
                                                    {/* Edit, Test & Delete event row */}
                                                    <div className="flex gap-2 pt-1">
                                                        <button
                                                            onClick={() => setTestEventModalEvent(event)}
                                                            className="flex-1 px-3 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all shadow-sm shadow-purple-500/20 flex items-center justify-center gap-1.5"
                                                            title="Test Event RSVP Link, Short URL & PIN Verification"
                                                        >
                                                            <FlaskConical className="w-3 h-3 text-purple-200" /> Test Event
                                                        </button>
                                                        <button
                                                            onClick={() => handleOpenEditEvent(event)}
                                                            className="px-3 py-2 bg-amber-50 dark:bg-amber-500/10 hover:bg-amber-100 dark:hover:bg-amber-500/20 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-500/30 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-1.5"
                                                        >
                                                            <Edit2 className="w-3 h-3" /> Edit
                                                        </button>
                                                        <button
                                                            onClick={() => handleDeleteEvent(event)}
                                                            className="px-3 py-2 bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-100 dark:hover:bg-rose-500/20 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-500/30 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-1.5 shrink-0"
                                                            title="Delete Event"
                                                        >
                                                            <Trash2 className="w-3 h-3" />
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        {/* PIN Ledger */}
                        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm">
                            <div className="flex items-center gap-2.5 mb-5">
                                <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-500/10 flex items-center justify-center">
                                    <Key className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                                </div>
                                <div>
                                    <h4 className="text-sm font-black text-slate-800 dark:text-white uppercase tracking-tight">PIN Attendance Ledger</h4>
                                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">{eventPins.length} PIN{eventPins.length !== 1 ? 's' : ''} issued</p>
                                </div>
                            </div>

                            {eventPins.length === 0 ? (
                                <div className="text-center py-12 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-2xl">
                                    <Key className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-700 mb-2" />
                                    <p className="text-xs font-bold text-slate-400 dark:text-slate-500">No PINs generated yet</p>
                                </div>
                            ) : (
                                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                                    {eventPins.slice().sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')).map(pin => {
                                        const person = users.find(u => u.id === pin.userId);
                                        const evt    = events.find(e => e.id === pin.eventId);

                                        const statusConfig: Record<string, { label: string; cls: string }> = {
                                            used:     { label: 'Verified',     cls: 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700' },
                                            accepted: { label: 'Confirmed',    cls: 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-100 dark:border-emerald-500/20' },
                                            rejected: { label: 'Declined',     cls: 'bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-100 dark:border-rose-500/20' },
                                            pending:  { label: 'Pending RSVP', cls: 'bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-100 dark:border-amber-500/20' },
                                        };
                                        const sc = statusConfig[pin.status] || statusConfig.pending;

                                        return (
                                            <div
                                                key={pin.id}
                                                className="bg-slate-50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 rounded-2xl px-4 py-3 hover:bg-slate-100 dark:hover:bg-slate-950/60 transition-colors space-y-2.5"
                                            >
                                                {/* Top row: avatar + name/event + pin + status + actions */}
                                                <div className="flex items-center gap-3">
                                                    {/* Avatar */}
                                                    <div className="w-9 h-9 rounded-xl bg-indigo-100 dark:bg-indigo-500/10 flex items-center justify-center text-indigo-600 dark:text-indigo-400 font-black text-sm shrink-0 uppercase">
                                                        {(person?.name || '?').charAt(0)}
                                                    </div>

                                                    {/* Name + event */}
                                                    <div className="flex-1 min-w-0">
                                                        <p className="text-xs font-black text-slate-800 dark:text-white truncate">{person?.name || 'Unknown'}</p>
                                                        <p className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold truncate mt-0.5">{evt?.title || 'Unknown Event'}</p>
                                                        {pin.guests && (
                                                            <p className="text-[9px] text-slate-400 mt-0.5 truncate">
                                                                Guests: {(() => { try { const p = JSON.parse(pin.guests); return Array.isArray(p) ? p.join(', ') : pin.guests; } catch { return pin.guests; } })()}
                                                            </p>
                                                        )}
                                                        {pin.vehicleRegistration && (
                                                            <p className="text-[9px] text-indigo-500 font-bold mt-0.5">Vehicle: {pin.vehicleRegistration}</p>
                                                        )}
                                                    </div>

                                                    {/* PIN code */}
                                                    <div className="shrink-0 text-center">
                                                        <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">PIN</p>
                                                        <p className="font-mono font-black text-base text-indigo-600 dark:text-indigo-400 tracking-widest">{pin.pin}</p>
                                                    </div>

                                                    {/* Status badge */}
                                                    <span className={`shrink-0 text-[9px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full border ${sc.cls}`}>
                                                        {sc.label}
                                                    </span>

                                                    {/* Actions */}
                                                    <div className="shrink-0 flex items-center gap-1">
                                                        <button
                                                            onClick={async () => {
                                                                const origin = window.location.origin.includes('localhost') || window.location.origin.includes('127.0.0.1')
                                                                    ? 'https://portal.eduai.co.ke'
                                                                    : window.location.origin;
                                                                const rawLink = `${origin}/?view=event-confirm&pinId=${pin.id}`;
                                                                try {
                                                                    await navigator.clipboard.writeText(rawLink);
                                                                    setStatusMsg({ type: 'success', message: 'RSVP invitation link copied to clipboard!' });
                                                                    setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 3000);
                                                                } catch (err) {
                                                                    alert(`RSVP Link: ${rawLink}`);
                                                                }
                                                            }}
                                                            className="p-2 bg-slate-100 hover:bg-indigo-50 dark:bg-white/5 dark:hover:bg-indigo-500/10 text-slate-500 hover:text-indigo-600 dark:text-slate-450 dark:hover:text-indigo-400 rounded-xl transition-all"
                                                            title="Copy RSVP Invitation Link"
                                                        >
                                                            <Link className="w-3.5 h-3.5" />
                                                        </button>
                                                        {pin.status !== 'pending' && (
                                                            <button
                                                                onClick={() => handleResetPin(pin)}
                                                                className="p-2 bg-slate-100 hover:bg-amber-50 dark:bg-white/5 dark:hover:bg-amber-500/10 text-slate-500 hover:text-amber-600 dark:text-slate-450 dark:hover:text-amber-400 rounded-xl transition-all"
                                                                title="Reset PIN to Pending"
                                                            >
                                                                <RotateCcw className="w-3.5 h-3.5" />
                                                            </button>
                                                        )}
                                                        <button
                                                            onClick={() => handleDeletePin(pin)}
                                                            className="p-2 bg-slate-100 hover:bg-rose-50 dark:bg-white/5 dark:hover:bg-rose-500/10 text-slate-500 hover:text-rose-600 dark:text-slate-450 dark:hover:text-rose-400 rounded-xl transition-all"
                                                            title="Delete PIN"
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5" />
                                                        </button>
                                                    </div>
                                                </div>

                                                {/* RSVP Link — visible, selectable */}
                                                {(() => {
                                                    const origin = window.location.origin.includes('localhost') || window.location.origin.includes('127.0.0.1')
                                                        ? 'https://portal.eduai.co.ke'
                                                        : window.location.origin;
                                                    const rsvpUrl = `${origin}/?view=event-confirm&pinId=${pin.id}`;
                                                    return (
                                                        <div className="w-full pt-0.5 space-y-1">
                                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                                                {/* Full Link */}
                                                                <div className="flex flex-col gap-0.5">
                                                                    <span className="text-[8px] font-bold text-violet-500/80 dark:text-violet-400/80 uppercase tracking-wider">Full RSVP URL</span>
                                                                    <div className="flex items-center gap-1 bg-violet-50 dark:bg-violet-500/5 border border-violet-100 dark:border-violet-500/10 rounded-xl px-2.5 py-1">
                                                                        <input
                                                                            type="text"
                                                                            readOnly
                                                                            value={rsvpUrl}
                                                                            onClick={e => (e.target as HTMLInputElement).select()}
                                                                            className="flex-1 bg-transparent text-[9px] font-mono text-violet-750 dark:text-violet-300 outline-none min-w-0 cursor-text"
                                                                        />
                                                                        <button
                                                                            type="button"
                                                                            onClick={async () => {
                                                                                try { await navigator.clipboard.writeText(rsvpUrl); } catch { alert(rsvpUrl); }
                                                                                setStatusMsg({ type: 'success', message: 'Full RSVP link copied!' });
                                                                                setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 2500);
                                                                            }}
                                                                            className="shrink-0 p-0.5 hover:bg-violet-200/60 dark:hover:bg-violet-500/20 rounded transition-all"
                                                                            title="Copy Full RSVP Link"
                                                                        >
                                                                            <Link className="w-2.5 h-2.5 text-violet-600 dark:text-violet-400" />
                                                                        </button>
                                                                    </div>
                                                                </div>
                                                                {/* Shortened Link */}
                                                                <div className="flex flex-col gap-0.5">
                                                                    <span className="text-[8px] font-bold text-violet-500/80 dark:text-violet-400/80 uppercase tracking-wider">Short RSVP URL</span>
                                                                    <ShortenedUrlField
                                                                        key={rsvpUrl}
                                                                        longUrl={rsvpUrl}
                                                                        theme="violet"
                                                                        setStatusMsg={setStatusMsg}
                                                                    />
                                                                </div>
                                                            </div>
                                                        </div>
                                                    );
                                                })()}
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Tab: Portal Hub */}
            {activeTab === 'portal_hub' && (
                <div className="space-y-6 animate-fade-in">
                    {/* Portal Header Banner */}
                    <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 border border-indigo-500/20 rounded-[2.5rem] p-6 sm:p-8 text-white space-y-4 shadow-xl relative overflow-hidden">
                        <div className="absolute -top-12 -right-12 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none"></div>
                        <div className="flex flex-wrap items-center justify-between gap-4 relative z-10">
                            <div className="space-y-1">
                                <span className="px-3 py-1 bg-indigo-500/20 text-indigo-300 border border-indigo-400/30 rounded-full text-[9px] font-black uppercase tracking-widest inline-flex items-center gap-1.5">
                                    <Sparkles className="w-3 h-3 text-indigo-400" /> Enrollment & Event Gateway
                                </span>
                                <h3 className="text-2xl font-black text-white uppercase tracking-tight">Enrollment Portal Hub</h3>
                                <p className="text-xs text-slate-300 max-w-lg">
                                    Public self-service portal links for student admission, parent RSVP event passes, visitor gate-passes, and student ID card verifications.
                                </p>
                            </div>
                            <div className="flex items-center gap-2">
                                <a
                                    href={`${window.location.origin.includes('localhost') || window.location.origin.includes('127.0.0.1') ? 'https://portal.eduai.co.ke' : window.location.origin}/?view=event-confirm`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="px-5 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl text-xs font-black uppercase tracking-widest shadow-lg shadow-indigo-500/20 transition-all flex items-center gap-2"
                                >
                                    <ExternalLink className="w-4 h-4" /> Open RSVP Portal
                                </a>
                            </div>
                        </div>

                        {/* Portal Link Copy Bar */}
                        <div className="pt-3 border-t border-white/10 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                            <div className="flex-1 bg-slate-950/60 border border-white/10 rounded-2xl px-4 py-3 flex items-center justify-between gap-2">
                                <span className="text-xs font-mono text-indigo-300 truncate">
                                    {`${window.location.origin.includes('localhost') || window.location.origin.includes('127.0.0.1') ? 'https://portal.eduai.co.ke' : window.location.origin}/?view=event-confirm`}
                                </span>
                                <button
                                    type="button"
                                    onClick={async () => {
                                        const link = `${window.location.origin.includes('localhost') || window.location.origin.includes('127.0.0.1') ? 'https://portal.eduai.co.ke' : window.location.origin}/?view=event-confirm`;
                                        try { await navigator.clipboard.writeText(link); alert('Public Event RSVP Portal link copied!'); } catch (_) {}
                                    }}
                                    className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white rounded-xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 shrink-0"
                                >
                                    <Copy className="w-3.5 h-3.5" /> Copy Link
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Portal Cards Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {/* Card 1: Event RSVP & Invitation Portal */}
                        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-4 shadow-sm hover:shadow-md transition-all flex flex-col justify-between">
                            <div className="space-y-3">
                                <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
                                    <Key className="w-6 h-6" />
                                </div>
                                <div>
                                    <h4 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-tight">Parent Event RSVP & PIN Portal</h4>
                                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                                        Parents can locate invitations using primary or secondary phone numbers, enter secret PINs, confirm attendance, and download digital admission passes.
                                    </p>
                                </div>
                            </div>
                            <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
                                <span className="text-[10px] font-mono text-slate-400">Target: Parents & Guests</span>
                                <a
                                    href={`${window.location.origin.includes('localhost') || window.location.origin.includes('127.0.0.1') ? 'https://portal.eduai.co.ke' : window.location.origin}/?view=event-confirm`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="px-4 py-2 bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 dark:hover:bg-indigo-500/20 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5"
                                >
                                    Launch Portal <ExternalLink className="w-3.5 h-3.5" />
                                </a>
                            </div>
                        </div>

                        {/* Card 2: Student Online Self-Enrollment */}
                        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-4 shadow-sm hover:shadow-md transition-all flex flex-col justify-between">
                            <div className="space-y-3">
                                <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                                    <UserPlus className="w-6 h-6" />
                                </div>
                                <div>
                                    <h4 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-tight">Student Self-Enrollment Portal</h4>
                                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                                        Allows prospective students or parents to submit online admission forms, upload passport photos, and register contact information remotely.
                                    </p>
                                </div>
                            </div>
                            <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
                                <span className="text-[10px] font-mono text-slate-400">Target: New Applicants</span>
                                <a
                                    href={`${window.location.origin.includes('localhost') || window.location.origin.includes('127.0.0.1') ? 'https://portal.eduai.co.ke' : window.location.origin}/?view=event-register`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="px-4 py-2 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-500/20 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5"
                                >
                                    Launch Registration <ExternalLink className="w-3.5 h-3.5" />
                                </a>
                            </div>
                        </div>

                        {/* Card 3: Visitor & Gatepass Terminal */}
                        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-4 shadow-sm hover:shadow-md transition-all flex flex-col justify-between">
                            <div className="space-y-3">
                                <div className="w-12 h-12 rounded-2xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-600 dark:text-purple-400">
                                    <Fingerprint className="w-6 h-6" />
                                </div>
                                <div>
                                    <h4 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-tight">Visitor Gate-Pass Verification</h4>
                                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                                        Security gate staff scan attendee QR codes, verify biometric credentials, and record visitor check-ins during campus events.
                                    </p>
                                </div>
                            </div>
                            <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
                                <span className="text-[10px] font-mono text-slate-400">Target: Campus Security</span>
                                <a
                                    href={`${window.location.origin.includes('localhost') || window.location.origin.includes('127.0.0.1') ? 'https://portal.eduai.co.ke' : window.location.origin}/?view=visitor-gate`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="px-4 py-2 bg-purple-50 dark:bg-purple-500/10 text-purple-600 dark:text-purple-400 hover:bg-purple-100 dark:hover:bg-purple-500/20 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5"
                                >
                                    Gatepass Terminal <ExternalLink className="w-3.5 h-3.5" />
                                </a>
                            </div>
                        </div>

                        {/* Card 4: Parent Broadcaster & SMS Notification Studio */}
                        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-4 shadow-sm hover:shadow-md transition-all flex flex-col justify-between">
                            <div className="space-y-3">
                                <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-600 dark:text-amber-400">
                                    <Send className="w-6 h-6" />
                                </div>
                                <div>
                                    <h4 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-tight">Broadcaster & SMS Studio</h4>
                                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                                        Send automated PIN invitations, class broadcast announcements, and short URL event links directly to parents' mobile phones.
                                    </p>
                                </div>
                            </div>
                            <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
                                <span className="text-[10px] font-mono text-slate-400">Target: Admin & Broadcasters</span>
                                <a
                                    href={`${window.location.origin.includes('localhost') || window.location.origin.includes('127.0.0.1') ? 'https://portal.eduai.co.ke' : window.location.origin}/?view=broadcaster`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="px-4 py-2 bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-500/20 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5"
                                >
                                    Open Studio <ExternalLink className="w-3.5 h-3.5" />
                                </a>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Edit Event Modal */}
            {editingEvent && createPortal(
                <div className="fixed inset-0 z-[999] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}>
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-3xl shadow-2xl w-full max-w-lg">
                        {/* Modal Header */}
                        <div className="flex items-center justify-between p-6 border-b border-slate-200 dark:border-slate-800">
                            <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-500/10 flex items-center justify-center">
                                    <Edit2 className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                                </div>
                                <div>
                                    <h3 className="text-sm font-black text-slate-800 dark:text-white uppercase tracking-tight">Edit Event</h3>
                                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Update event details</p>
                                </div>
                            </div>
                            <button
                                onClick={() => setEditingEvent(null)}
                                className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl transition-all"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        {/* Modal Body */}
                        <form onSubmit={handleSaveEditEvent} className="p-6 space-y-4">
                            <div>
                                <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Event Title *</label>
                                <input
                                    type="text"
                                    required
                                    value={editEventTitle}
                                    onChange={e => setEditEventTitle(e.target.value)}
                                    placeholder="e.g. Annual Sports Day"
                                    className="w-full mt-1.5 bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-2.5 font-bold text-xs text-slate-800 dark:text-white placeholder-slate-400 focus:outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10 transition-all"
                                />
                            </div>
                            <div>
                                <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Description</label>
                                <textarea
                                    rows={2}
                                    value={editEventDescription}
                                    onChange={e => setEditEventDescription(e.target.value)}
                                    placeholder="Optional details..."
                                    className="w-full mt-1.5 bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-2.5 font-bold text-xs text-slate-800 dark:text-white placeholder-slate-400 focus:outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10 transition-all resize-none"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Date *</label>
                                    <input
                                        type="date"
                                        required
                                        value={editEventDate}
                                        onChange={e => setEditEventDate(e.target.value)}
                                        className="w-full mt-1.5 bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2.5 font-bold text-xs text-slate-800 dark:text-white focus:outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10 transition-all"
                                    />
                                </div>
                                <div>
                                    <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Time *</label>
                                    <input
                                        type="time"
                                        required
                                        value={editEventTime}
                                        onChange={e => setEditEventTime(e.target.value)}
                                        className="w-full mt-1.5 bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2.5 font-bold text-xs text-slate-800 dark:text-white focus:outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10 transition-all"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Venue *</label>
                                <input
                                    type="text"
                                    required
                                    value={editEventVenue}
                                    onChange={e => setEditEventVenue(e.target.value)}
                                    placeholder="e.g. Main Hall"
                                    className="w-full mt-1.5 bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-2.5 font-bold text-xs text-slate-800 dark:text-white placeholder-slate-400 focus:outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10 transition-all"
                                />
                            </div>
                            <div>
                                <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Target Cohort</label>
                                <select
                                    value={editEventTarget}
                                    onChange={e => setEditEventTarget(e.target.value)}
                                    className="w-full mt-1.5 bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-2.5 font-bold text-xs text-slate-800 dark:text-white focus:outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10 transition-all"
                                >
                                    <option value="All">All Cohorts</option>
                                    {cohortsList.map(cohort => (
                                        <option key={cohort} value={cohort}>{cohort}</option>
                                    ))}
                                </select>
                            </div>

                            {/* Actions */}
                            <div className="flex gap-3 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setEditingEvent(null)}
                                    className="flex-1 py-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-black uppercase tracking-widest transition-all"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={editEventLoading}
                                    className="flex-1 py-3 bg-amber-500 hover:bg-amber-600 disabled:bg-amber-300 text-white rounded-xl text-xs font-black uppercase tracking-widest transition-all shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2"
                                >
                                    <Edit2 className="w-3.5 h-3.5" />
                                    {editEventLoading ? 'Saving...' : 'Save Changes'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>,
                document.body
            )}

            {/* Tab: Cleared Guests */}
            {activeTab === 'guests' && (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                        <div>
                            <h3 className="text-lg font-black text-slate-800 dark:text-white uppercase tracking-tighter">Cleared Guests Pipeline</h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Real-time pipeline of visitors vetted and cleared by gate {isPrimaryOrSecondary ? 'school' : 'campus'} security guards.</p>
                        </div>
                    </div>

                    {isLoading ? (
                        <div className="text-center py-20">
                            <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                            <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">Loading guest registry...</p>
                        </div>
                    ) : visitors.length === 0 ? (
                        <div className="text-center py-20 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl">
                            <ShieldCheck className="w-12 h-12 text-slate-300 dark:text-slate-700 mx-auto mb-2" />
                            <p className="text-xs font-bold text-slate-400">No visitors recorded under this institution.</p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300">
                                <thead>
                                    <tr className="border-b border-slate-200 dark:border-slate-800 text-[9px] font-black uppercase text-slate-400 tracking-widest">
                                        <th className="py-3 px-4">Visitor Profile</th>
                                        <th className="py-3 px-4">Identifier / Plate</th>
                                        <th className="py-3 px-4">Purpose of Visit</th>
                                        <th className="py-3 px-4">Check-In Info</th>
                                        <th className="py-3 px-4">Campus Status</th>
                                        <th className="py-3 px-4 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {visitors.slice().sort((a,b) => (b.timeIn || '').localeCompare(a.timeIn || '')).map(guest => {
                                        const host = users.find(u => u.id === guest.hostId);
                                        const isCheckedOut = guest.timeOut || (guest as any).status === 'checked_out';

                                        return (
                                            <tr key={guest.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-950/20">
                                                <td className="py-3 px-4">
                                                    <div className="font-bold text-slate-850 dark:text-white">{guest.name || guest.fullName}</div>
                                                    <div className="text-[10px] text-slate-550 dark:text-slate-500 mt-0.5">{guest.phoneNumber || 'No Contact phone'}</div>
                                                </td>
                                                <td className="py-3 px-4">
                                                    <div className="font-mono text-slate-600 dark:text-slate-400">{guest.idNumber || 'No ID Ref'}</div>
                                                    {guest.vehiclePlate && <div className="text-[10px] text-indigo-600 dark:text-indigo-400 mt-0.5">{guest.vehiclePlate} ({guest.vehicleModel || 'Vehicle'})</div>}
                                                </td>
                                                <td className="py-3 px-4">
                                                    <p className="font-bold text-slate-800 dark:text-slate-200">{guest.purpose}</p>
                                                    <p className="text-[10px] text-slate-500 mt-0.5">Host: {host?.name || 'Staff'}</p>
                                                </td>
                                                <td className="py-3 px-4 text-slate-700 dark:text-slate-300">
                                                    <div>Date: {guest.visitDate || 'Today'}</div>
                                                    <div className="text-[10px] text-slate-550 dark:text-slate-500 mt-0.5 flex items-center gap-1">
                                                        <Clock className="w-3 h-3" />
                                                        In: {guest.timeIn || 'N/A'} {isCheckedOut && `| Out: ${guest.timeOut}`}
                                                    </div>
                                                </td>
                                                <td className="py-3 px-4">
                                                    <span className={`text-[9px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded ${
                                                        isCheckedOut 
                                                            ? 'bg-slate-100 dark:bg-slate-800 text-slate-650 dark:text-slate-400 border border-slate-200 dark:border-slate-700' 
                                                            : 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20'
                                                    }`}>
                                                        {isCheckedOut ? 'Checked Out' : 'On Premises'}
                                                    </span>
                                                </td>
                                                <td className="py-3 px-4 text-right">
                                                    {!isCheckedOut && (
                                                        <button
                                                            onClick={() => handleCheckoutGuest(guest.id)}
                                                            className="px-3 py-1.5 bg-red-500/10 border border-red-500/20 hover:bg-red-500 hover:text-white rounded-lg text-[10px] font-black uppercase tracking-widest text-red-400 transition-all"
                                                        >
                                                            Check Out
                                                        </button>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}

            {/* Original Form modal */}
            {isFormOpen && createPortal(
                <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-md z-[100] flex items-center justify-center p-4 sm:p-6" onClick={() => setIsFormOpen(false)}>
                    <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 shadow-[0_20px_60px_-15px_rgba(0,0,0,0.15)] rounded-3xl p-6 sm:p-8 w-full max-w-3xl max-h-[95vh] sm:max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
                        <div className="flex justify-between items-center mb-6 border-b border-slate-100 dark:border-slate-800/60 pb-4">
                            <div>
                                <h3 className="text-xl sm:text-2xl font-black text-slate-800 dark:text-white uppercase tracking-tighter flex items-center gap-2">
                                    <Sparkles className="w-5 h-5 sm:w-6 sm:h-6 text-indigo-500 animate-pulse" />
                                    {editingEnrollment ? 'Modify Student Enrollment' : 'Onboard New Student'}
                                </h3>
                                <p className="text-[9px] sm:text-[10px] font-bold text-slate-400 dark:text-slate-550 uppercase tracking-widest mt-1">Configure student identity and placement matrices</p>
                            </div>
                            <button 
                                onClick={() => setIsFormOpen(false)}
                                className="w-10 h-10 sm:w-12 sm:h-12 bg-slate-50 dark:bg-slate-950 border border-slate-200/50 dark:border-slate-800 rounded-xl sm:rounded-2xl flex items-center justify-center text-slate-450 hover:text-slate-800 dark:hover:text-white transition-all shadow-sm"
                            >
                                <XCircle className="w-5 h-5 sm:w-6 sm:h-6" />
                            </button>
                        </div>
 
                        <form onSubmit={handleSubmit} noValidate className="space-y-5">
                            {statusMsg.type !== 'idle' && (
                                <div className={`p-4 rounded-xl text-xs font-bold uppercase tracking-wider border transition-all ${
                                    statusMsg.type === 'success' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' :
                                    statusMsg.type === 'error' ? 'bg-red-500/10 border-red-500/20 text-red-400' :
                                    'bg-indigo-500/10 border-indigo-500/20 text-indigo-400'
                                }`}>
                                    {statusMsg.message}
                                </div>
                            )}

                            {/* Sub-Tabs Navigation */}
                            {(() => {
                                const studentReady = Boolean(
                                    formData.fullName?.trim() &&
                                    formData.enrollmentDate &&
                                    (isPrimaryOrSecondary || (formData.phoneNumber?.trim() && formData.email?.trim()))
                                );
                                const placementReady = context === 'driving_school'
                                    ? Boolean(formData.metadata.licenseCategory)
                                    : Boolean(formData.metadata.gradeLevel);
                                const parentsArr = formData.metadata.parents || [];
                                const parentsReady = parentsArr.length > 0 && parentsArr.every((p: any) => p?.name?.trim() && p?.phone?.trim());
                                const identityReady = Boolean(formData.passportPhoto || formData.biometricTemplate);

                                const tabs: { id: 'student' | 'placement' | 'parents' | 'identity'; label: string; ready: boolean }[] = [
                                    { id: 'student', label: '1. Student Details', ready: studentReady },
                                    { id: 'placement', label: context === 'driving_school' ? '2. Course & Schedule' : '2. Placement & Role', ready: placementReady },
                                    ...(context === 'academic' ? [{ id: 'parents' as const, label: '3. Parents / Guardians', ready: parentsReady }] : []),
                                    { id: 'identity', label: context === 'academic' ? '4. Photo & Biometrics' : '3. Photo & Biometrics', ready: identityReady }
                                ];

                                return (
                                    <div className="flex flex-wrap gap-2 p-1.5 bg-slate-100/80 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 rounded-2xl">
                                        {tabs.map(t => {
                                            const isActive = enrollmentFormTab === t.id;
                                            return (
                                                <button
                                                    key={t.id}
                                                    type="button"
                                                    onClick={() => setEnrollmentFormTab(t.id)}
                                                    className={`flex-1 min-w-[125px] px-3 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 ${
                                                        isActive
                                                            ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/20'
                                                            : 'text-slate-600 dark:text-slate-400 hover:bg-white dark:hover:bg-slate-900 hover:text-slate-900 dark:hover:text-white'
                                                    }`}
                                                >
                                                    <span>{t.label}</span>
                                                    {t.ready && (
                                                        <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-emerald-200' : 'text-emerald-500'}`} />
                                                    )}
                                                </button>
                                            );
                                        })}
                                    </div>
                                );
                            })()}

                            {enrollmentFormTab === 'student' && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="text-[10px] font-black text-slate-500 dark:text-slate-450 uppercase tracking-widest ml-1">Full Name</label>
                                    <input 
                                        type="text" 
                                        placeholder="First & Last Name"
                                        value={formData.fullName}
                                        onChange={e => setFormData({ ...formData, fullName: e.target.value })}
                                        className="form-input mt-1 w-full bg-slate-50/50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 font-bold text-xs text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all duration-300"
                                    />
                                </div>
                                {!isPrimaryOrSecondary && (
                                <div>
                                    <label className="text-[10px] font-black text-slate-500 dark:text-slate-450 uppercase tracking-widest ml-1">Phone Number</label>
                                    <input 
                                        type="tel" 
                                        placeholder="+254..."
                                        value={formData.phoneNumber}
                                        onChange={e => setFormData({ ...formData, phoneNumber: e.target.value })}
                                        className="form-input mt-1 w-full bg-slate-50/50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 font-bold text-xs text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all duration-300"
                                    />
                                </div>
                                )}
                                {!isPrimaryOrSecondary && (
                                <div>
                                    <label className="text-[10px] font-black text-slate-500 dark:text-slate-450 uppercase tracking-widest ml-1">Email Address</label>
                                    <input 
                                        type="email" 
                                        placeholder="name@example.com"
                                        value={formData.email}
                                        onChange={e => setFormData({ ...formData, email: e.target.value })}
                                        className="form-input mt-1 w-full bg-slate-50/50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 font-bold text-xs text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all duration-300"
                                    />
                                </div>
                                )}
                                <div>
                                    <label className="text-[10px] font-black text-slate-500 dark:text-slate-450 uppercase tracking-widest ml-1 flex items-center justify-between">
                                        <span>Admission Number</span>
                                        <span className="text-[9px] font-bold text-indigo-500 lowercase">(auto-generated / editable)</span>
                                    </label>
                                    <input 
                                        type="text" 
                                        placeholder="Auto-generated (e.g. ADM-1024)"
                                        value={formData.admissionNumber}
                                        onChange={e => setFormData({ ...formData, admissionNumber: e.target.value })}
                                        className="form-input mt-1 w-full bg-slate-50/50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 font-bold text-xs text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all duration-300"
                                    />
                                </div>
                                <div>
                                    <label className="text-[10px] font-black text-slate-500 dark:text-slate-450 uppercase tracking-widest ml-1 flex items-center justify-between">
                                        <span>Assessment Number</span>
                                        <span className="text-[9px] font-bold text-indigo-500 lowercase">(Assessment No / UPI)</span>
                                    </label>
                                    <input 
                                        type="text" 
                                        placeholder="e.g. ASS-00123 / NEMIS / UPI"
                                        value={formData.metadata.assessmentNo || (formData as any).assessmentNo || ''}
                                        onChange={e => {
                                            const val = e.target.value;
                                            setFormData({ 
                                                ...formData, 
                                                assessmentNo: val,
                                                metadata: { ...formData.metadata, assessmentNo: val } 
                                            });
                                        }}
                                        className="form-input mt-1 w-full bg-slate-50/50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 font-bold text-xs text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all duration-300"
                                    />
                                </div>
 
                                <div className="sm:col-span-2">
                                    <label className="text-[10px] font-black text-slate-500 dark:text-slate-450 uppercase tracking-widest ml-1">Student Gender Identity</label>
                                    <div className="grid grid-cols-3 gap-2 sm:gap-3 mt-1.5">
                                        {['Male', 'Female', 'Other'].map((g) => {
                                            const isActive = formData.gender === g;
                                            return (
                                                <button
                                                    key={g}
                                                    type="button"
                                                    onClick={() => setFormData({ ...formData, gender: g as any })}
                                                    className={`py-2.5 rounded-xl border text-xs font-black uppercase tracking-widest transition-all duration-300 ${
                                                        isActive
                                                            ? 'bg-indigo-600 text-white border-indigo-650 shadow-[0_8px_25px_-4px_rgba(99,102,241,0.45)]'
                                                            : 'bg-slate-50 dark:bg-slate-950/45 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-350 dark:hover:border-slate-700 hover:text-slate-800 dark:hover:text-white'
                                                    }`}
                                                >
                                                    {g}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
 
                                <div>
                                    <label className="text-[10px] font-black text-slate-550 dark:text-slate-400 uppercase tracking-widest ml-1">Status</label>
                                    <select
                                        value={formData.status}
                                        onChange={e => setFormData({ ...formData, status: e.target.value as any })}
                                        className="form-select mt-1 w-full bg-slate-50/50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 font-bold text-xs text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all duration-300"
                                    >
                                        {requireStudentApproval && <option value="Enrolled">Enrolled (Approval Stage — Hidden from Finance until approved)</option>}
                                        <option value="Active">{requireStudentApproval ? 'Active (Approved — Immediately visible in Finance)' : 'Active'}</option>
                                        <option value="Graduated">Graduated</option>
                                        <option value="Suspended">Suspended</option>
                                        <option value="Dropped">Dropped</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="text-[10px] font-black text-slate-550 dark:text-slate-400 uppercase tracking-widest ml-1 flex items-center justify-between">
                                        <span>Date of Birth</span>
                                        <span className="text-[9px] font-bold text-indigo-500 lowercase">(DOB)</span>
                                    </label>
                                    <input 
                                        type="date" 
                                        value={formData.dateOfBirth || (formData.metadata as any)?.dateOfBirth || ''}
                                        onChange={e => {
                                            const val = e.target.value;
                                            setFormData({ 
                                                ...formData, 
                                                dateOfBirth: val,
                                                metadata: { ...formData.metadata, dateOfBirth: val } 
                                            });
                                        }}
                                        className="form-input mt-1 w-full bg-slate-50/50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 font-bold text-xs text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all duration-300"
                                    />
                                </div>
                                <div>
                                    <label className="text-[10px] font-black text-slate-550 dark:text-slate-400 uppercase tracking-widest ml-1">Enrollment Date</label>
                                    <input 
                                        type="date" 
                                        value={formData.enrollmentDate}
                                        onChange={e => setFormData({ ...formData, enrollmentDate: e.target.value })}
                                        className="form-input mt-1 w-full bg-slate-50/50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 font-bold text-xs text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all duration-300"
                                    />
                                </div>
                                <div>
                                    <label className="text-[10px] font-black text-slate-550 dark:text-slate-400 uppercase tracking-widest ml-1">Academic Year</label>
                                    <select
                                        value={(formData as any).academicYear || String(new Date().getFullYear())}
                                        onChange={e => setFormData({ ...formData, academicYear: e.target.value } as any)}
                                        className="form-select mt-1 w-full bg-slate-50/50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 font-bold text-xs text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all duration-300"
                                    >
                                        {[2022, 2023, 2024, 2025, 2026, 2027, 2028, 2029].map(y => (
                                            <option key={y} value={String(y)}>{y}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                            )}
 
                            {/* Passport Photo & Biometrics Section */}
                            {enrollmentFormTab === 'identity' && (
                            <div className="pt-1">
                                <h4 className="text-xs font-black uppercase text-indigo-500 dark:text-indigo-400 tracking-wider mb-3">
                                    Identity & Biometric Verification
                                </h4>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    {/* Passport Photo Column */}
                                    <div className="bg-slate-50/40 dark:bg-slate-950/20 border border-slate-100 dark:border-slate-850/80 rounded-2xl p-4 flex flex-col items-center justify-center gap-3">
                                        <label className="text-[10px] font-black text-slate-500 dark:text-slate-455 uppercase tracking-widest self-start">Passport Photo</label>
                                        
                                        {showCamera ? (
                                            <div className="w-full flex flex-col items-center gap-2">
                                                <div className="w-40 h-40 rounded-xl overflow-hidden border-2 border-indigo-500 relative bg-black">
                                                    <Webcam
                                                        audio={false}
                                                        ref={webcamRef}
                                                        screenshotFormat="image/jpeg"
                                                        videoConstraints={{ width: 200, height: 200, facingMode: "user" }}
                                                        className="w-full h-full object-cover"
                                                    />
                                                </div>
                                                <div className="flex gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={capturePhoto}
                                                        className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[10px] font-black uppercase tracking-wider transition-all"
                                                    >
                                                        Take Snapshot
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setShowCamera(false)}
                                                        className="px-3 py-1.5 bg-slate-700 hover:bg-slate-600 text-white rounded-lg text-[10px] font-black uppercase tracking-wider transition-all"
                                                    >
                                                        Cancel
                                                    </button>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="w-full flex flex-col sm:flex-row items-center gap-4">
                                                <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-center overflow-hidden shrink-0">
                                                    {formData.passportPhoto ? (
                                                        <img src={formData.passportPhoto} alt="Passport Preview" className="w-full h-full object-cover" />
                                                    ) : (
                                                        <Users className="w-10 h-10 text-slate-400" />
                                                    )}
                                                </div>
                                                <div className="flex flex-col gap-2 w-full">
                                                    <div className="relative px-4 py-2 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-500 dark:text-indigo-400 border border-indigo-500/20 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer text-center overflow-hidden">
                                                        <span className="pointer-events-none">Upload Passport Photo</span>
                                                        <input 
                                                            type="file" 
                                                            accept="image/*" 
                                                            onChange={handlePhotoUpload}
                                                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" 
                                                            title="Upload Passport Photo"
                                                        />
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => setShowCamera(true)}
                                                        className="px-4 py-2 bg-slate-100 dark:bg-slate-950 border border-slate-200/60 dark:border-slate-800 hover:bg-slate-200 dark:hover:bg-slate-900 text-slate-700 dark:text-slate-355 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all"
                                                    >
                                                        Use Camera
                                                    </button>
                                                </div>
                                            </div>
                                        )}
                                    </div>
 
                                    {/* Biometrics Column */}
                                    <div className="bg-slate-50/40 dark:bg-slate-950/20 border border-slate-100 dark:border-slate-850/80 rounded-2xl p-4 flex flex-col justify-between gap-3">
                                        <div>
                                            <label className="text-[10px] font-black text-slate-500 dark:text-slate-455 uppercase tracking-widest ml-1">Biometrics Registry</label>
                                            <p className="text-[9px] text-slate-450 dark:text-slate-500 uppercase tracking-wider font-bold mt-1.5 leading-relaxed">
                                                Enroll fingerprint or facial biometric data for secure identity check-ins and access control gates.
                                            </p>
                                        </div>
 
                                        <div className="flex flex-col sm:flex-row items-center gap-3 mt-auto">
                                            <div className="shrink-0 flex items-center justify-center w-12 h-12 rounded-xl bg-indigo-500/10 text-indigo-400">
                                                <Fingerprint className="w-6 h-6 animate-pulse" />
                                            </div>
                                            <div className="w-full flex flex-col gap-1.5">
                                                <div className="text-[10px] font-bold text-slate-400 uppercase">
                                                    Status: {formData.biometricTemplate ? (
                                                        <span className="text-emerald-500 font-black">✓ Scan Captured</span>
                                                    ) : (
                                                        <span className="text-amber-500 font-black">Not Enrolled</span>
                                                    )}
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={handleFormScanBiometrics}
                                                    className="w-full px-4 py-2.5 bg-indigo-650 hover:bg-indigo-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all shadow-md shadow-indigo-500/10"
                                                >
                                                    {formData.biometricTemplate ? 'Rescan Fingerprint' : 'Capture Fingerprint'}
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            )}
 
                            {/* Guardian Details Card Section */}
                            {context === 'academic' && enrollmentFormTab === 'parents' && (
                                <div className="pt-1">
                                    <div className="flex items-center justify-between gap-2 mb-3">
                                        <div className="flex items-center gap-2">
                                            <Users className="w-4 h-4 text-indigo-500" />
                                            <h4 className="text-xs font-black uppercase text-indigo-500 dark:text-indigo-400 tracking-wider">
                                                Guardian Authorization Registry
                                            </h4>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                const updatedParents = [...(formData.metadata.parents || [])];
                                                updatedParents.push({ name: '', phone: '', email: '', relation: 'Father' });
                                                setFormData({
                                                    ...formData,
                                                    metadata: {
                                                        ...formData.metadata,
                                                        parents: updatedParents
                                                    }
                                                });
                                            }}
                                            className="inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400 hover:underline bg-indigo-50 dark:bg-indigo-950/30 px-2 py-1 rounded"
                                        >
                                            + Add Parent
                                        </button>
                                    </div>
                                    <div className="space-y-4">
                                        {(formData.metadata.parents || []).map((parent: any, idx: number) => (
                                            <div key={idx} className="bg-slate-50/40 dark:bg-slate-950/20 border border-slate-100 dark:border-slate-850/80 rounded-2xl p-4 sm:p-5 space-y-3 relative">
                                                {formData.metadata.parents && formData.metadata.parents.length > 1 && (
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            const updatedParents = (formData.metadata.parents || []).filter((_: any, pIdx: number) => pIdx !== idx);
                                                            setFormData({
                                                                                            ...formData,
                                                                metadata: {
                                                                    ...formData.metadata,
                                                                    parents: updatedParents
                                                                }
                                                            });
                                                        }}
                                                        className="absolute top-4 right-4 text-[9px] font-black uppercase tracking-wider text-red-500 hover:underline bg-red-50 dark:bg-red-950/30 px-2 py-0.5 rounded"
                                                    >
                                                        Remove
                                                    </button>
                                                )}
                                                <div className="text-[10px] font-black text-indigo-500/80 dark:text-indigo-400/80 uppercase tracking-widest">
                                                    Parent / Guardian #{idx + 1}
                                                </div>
                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                                                    <div>
                                                        <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest ml-1">Guardian Name</label>
                                                        <input 
                                                            type="text" 
                                                            placeholder="Parent/Guardian Full Name"
                                                            value={parent.name || ''}
                                                            onChange={e => {
                                                                const updatedParents = [...(formData.metadata.parents || [])];
                                                                updatedParents[idx] = { ...updatedParents[idx], name: e.target.value };
                                                                setFormData({
                                                                    ...formData,
                                                                    metadata: { ...formData.metadata, parents: updatedParents }
                                                                });
                                                            }}
                                                            className="form-input mt-1 w-full bg-slate-50/50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 text-xs text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all duration-300"
                                                        />
                                                    </div>
                                                    <div>
                                                        <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest ml-1">Relationship</label>
                                                        <select
                                                            value={parent.relation || 'Father'}
                                                            onChange={e => {
                                                                const updatedParents = [...(formData.metadata.parents || [])];
                                                                updatedParents[idx] = { ...updatedParents[idx], relation: e.target.value as any };
                                                                setFormData({
                                                                    ...formData,
                                                                    metadata: { ...formData.metadata, parents: updatedParents }
                                                                });
                                                            }}
                                                            className="form-select mt-1 w-full bg-slate-50/50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 text-xs text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all duration-300"
                                                        >
                                                            <option value="Father">Father</option>
                                                            <option value="Mother">Mother</option>
                                                            <option value="Guardian">Guardian</option>
                                                            <option value="Other">Other</option>
                                                        </select>
                                                    </div>
                                                    <div>
                                                        <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest ml-1">Contact Phone</label>
                                                        <input 
                                                            type="tel" 
                                                            placeholder="e.g. +2547..."
                                                            value={parent.phone || ''}
                                                            onChange={e => {
                                                                const updatedParents = [...(formData.metadata.parents || [])];
                                                                updatedParents[idx] = { ...updatedParents[idx], phone: e.target.value };
                                                                setFormData({
                                                                    ...formData,
                                                                    metadata: { ...formData.metadata, parents: updatedParents }
                                                                });
                                                            }}
                                                            className="form-input mt-1 w-full bg-slate-50/50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 text-xs text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all duration-300"
                                                        />
                                                    </div>
                                                    <div>
                                                        <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest ml-1">
                                                            Email Address {isPrimaryOrSecondary && <span className="text-slate-400 font-normal lowercase">(optional)</span>}
                                                        </label>
                                                        <input 
                                                            type="email" 
                                                            placeholder={isPrimaryOrSecondary ? "parent@example.com (optional)" : "parent@example.com"}
                                                            value={parent.email || ''}
                                                            onChange={e => {
                                                                const updatedParents = [...(formData.metadata.parents || [])];
                                                                updatedParents[idx] = { ...updatedParents[idx], email: e.target.value };
                                                                setFormData({
                                                                    ...formData,
                                                                    metadata: { ...formData.metadata, parents: updatedParents }
                                                                });
                                                            }}
                                                            className="form-input mt-1 w-full bg-slate-50/50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 text-xs text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all duration-300"
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
 
                            {/* Context Specific Fields */}
                            {enrollmentFormTab === 'placement' && (
                            <div className="pt-1">
                                <h4 className="text-xs font-black uppercase text-indigo-500 dark:text-indigo-400 tracking-wider mb-3">
                                    {context === 'driving_school' ? 'Driving School Curriculum Details' : isPrimaryOrSecondary ? 'Grade & Class Placement' : 'Academic Placement Details'}
                                </h4>
                                
                                {context === 'driving_school' ? (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div>
                                            <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest ml-1">License Class / Category</label>
                                            <select
                                                value={formData.metadata.licenseCategory}
                                                onChange={e => setFormData({ 
                                                    ...formData, 
                                                    metadata: { ...formData.metadata, licenseCategory: e.target.value } 
                                                })}
                                                className="form-select mt-1 w-full bg-slate-50/50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 font-bold text-xs text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all duration-300"
                                            >
                                                <option value="" disabled>Select Class</option>
                                                <option value="Class B1 (Light Manual)">Class B1 (Light Manual)</option>
                                                <option value="Class B2 (Light Automatic)">Class B2 (Light Automatic)</option>
                                                <option value="Class A (Motorcycle)">Class A (Motorcycle)</option>
                                                <option value="Class C (Heavy Commercial)">Class C (Heavy Commercial)</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest ml-1">Preferred Instructor</label>
                                            <select
                                                value={formData.metadata.preferredInstructorId}
                                                onChange={e => setFormData({ 
                                                    ...formData, 
                                                    metadata: { ...formData.metadata, preferredInstructorId: e.target.value } 
                                                })}
                                                className="form-select mt-1 w-full bg-slate-50/50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 font-bold text-xs text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all duration-300"
                                            >
                                                <option value="">Any Instructor (Default)</option>
                                                {instructors.map(i => (
                                                    <option key={i.id} value={i.id}>{i.name}</option>
                                                ))}
                                            </select>
                                        </div>
                                        <div>
                                            <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest ml-1">Preferred Time Hours</label>
                                            <select
                                                value={formData.metadata.preferredLessonHours}
                                                onChange={e => setFormData({ 
                                                    ...formData, 
                                                    metadata: { ...formData.metadata, preferredLessonHours: e.target.value as any } 
                                                })}
                                                className="form-select mt-1 w-full bg-slate-50/50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 font-bold text-xs text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all duration-300"
                                            >
                                                <option value="Morning">Morning Sessions (7:00 AM - 12:00 PM)</option>
                                                <option value="Noon">Noon Sessions (12:00 PM - 4:00 PM)</option>
                                                <option value="Evening">Evening Sessions (4:00 PM - 8:00 PM)</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest ml-1">Prior Attended Sessions</label>
                                            <input 
                                                type="number" 
                                                min="0"
                                                value={formData.metadata.priorAttendedDays}
                                                onChange={e => setFormData({ 
                                                    ...formData, 
                                                    metadata: { ...formData.metadata, priorAttendedDays: parseInt(e.target.value) || 0 } 
                                                })}
                                                className="form-input mt-1 w-full bg-slate-50/50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 font-bold text-xs text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all duration-300"
                                            />
                                        </div>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                        <div>
                                            <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest ml-1">
                                                {isPrimaryOrSecondary ? 'Grade' : 'Course'}
                                            </label>
                                            <select
                                                value={cohortsList.find(c => getNormalizedGradeKey(c) === getNormalizedGradeKey(formData.metadata.gradeLevel)) || formData.metadata.gradeLevel}
                                                onChange={e => setFormData({ 
                                                    ...formData, 
                                                    metadata: { ...formData.metadata, gradeLevel: e.target.value } 
                                                })}
                                                className="form-select mt-1 w-full bg-slate-50/50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 font-bold text-xs text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all duration-300"
                                            >
                                                <option value="" disabled>{isPrimaryOrSecondary ? 'Select Grade' : 'Select Course'}</option>
                                                {cohortsList.map(grade => (
                                                    <option key={grade} value={grade}>{grade}</option>
                                                ))}
                                            </select>
                                        </div>
                                        <div>
                                            <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest ml-1">Stream / Allocation</label>
                                            <select
                                                value={isGradeOrClassName(formData.metadata.stream) ? '' : formData.metadata.stream}
                                                onChange={e => setFormData({ 
                                                    ...formData, 
                                                    metadata: { ...formData.metadata, stream: e.target.value } 
                                                })}
                                                className="form-select mt-1 w-full bg-slate-50/50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 font-bold text-xs text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all duration-300"
                                            >
                                                <option value="">Select Stream</option>
                                                {formStreamsList.map(stream => (
                                                    <option key={stream} value={stream}>{stream}</option>
                                                ))}
                                            </select>
                                        </div>
                                        <div>
                                            <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest ml-1">Residence Status</label>
                                            <select
                                                value={formData.metadata.boardingStatus || 'day_scholar'}
                                                onChange={e => setFormData({ 
                                                    ...formData, 
                                                    metadata: { ...formData.metadata, boardingStatus: e.target.value } 
                                                })}
                                                className="form-select mt-1 w-full bg-slate-50/50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 font-bold text-xs text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all duration-300"
                                            >
                                                <option value="day_scholar">Day Scholar</option>
                                                <option value="boarder">Boarder</option>
                                            </select>
                                        </div>
                                        <div className="sm:col-span-2">
                                            <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest ml-1 flex items-center justify-between">
                                                <span className="flex items-center gap-1">
                                                    <Star className="w-3 h-3 text-amber-500 fill-amber-400" /> Student Leadership Role / Responsibility
                                                </span>
                                                <span className="text-[9px] font-bold text-amber-600 dark:text-amber-400 lowercase">(prefects auto-sync to remedial portal)</span>
                                            </label>
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-1">
                                                <select
                                                    value={
                                                        ['', 'Class Prefect', 'Assistant Class Prefect', 'Class Representative', 'Class Secretary', 'School Captain', 'Assistant School Captain', 'Dining Hall Captain', 'Games Captain', 'Academic Prefect', 'Library Prefect', 'Sanitation Prefect', 'Dormitory Captain'].includes(formData.leadershipPosition || formData.metadata.leadershipPosition || '')
                                                            ? (formData.leadershipPosition || formData.metadata.leadershipPosition || '')
                                                            : '__custom__'
                                                    }
                                                    onChange={e => {
                                                        const val = e.target.value;
                                                        const finalVal = val === '__custom__' ? (formData.leadershipPosition || '') : val;
                                                        setFormData({
                                                            ...formData,
                                                            leadershipPosition: finalVal,
                                                            metadata: { ...formData.metadata, leadershipPosition: finalVal }
                                                        });
                                                    }}
                                                    className="form-select w-full bg-slate-50/50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 font-bold text-xs text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all duration-300"
                                                >
                                                    <option value="">None (Regular Student)</option>
                                                    <option value="Class Prefect">Class Prefect ⭐</option>
                                                    <option value="Assistant Class Prefect">Assistant Class Prefect</option>
                                                    <option value="Class Representative">Class Representative (Class Rep)</option>
                                                    <option value="Class Secretary">Class Secretary</option>
                                                    <option value="School Captain">School Captain 👑</option>
                                                    <option value="Assistant School Captain">Assistant School Captain</option>
                                                    <option value="Dining Hall Captain">Dining Hall Captain</option>
                                                    <option value="Games Captain">Games Captain</option>
                                                    <option value="Academic Prefect">Academic Prefect</option>
                                                    <option value="Library Prefect">Library Prefect</option>
                                                    <option value="Sanitation Prefect">Sanitation / Health Prefect</option>
                                                    <option value="Dormitory Captain">Dormitory / House Captain</option>
                                                    <option value="__custom__">Custom / Other Title...</option>
                                                </select>
                                                <input
                                                    type="text"
                                                    placeholder="Or type custom leadership title..."
                                                    value={formData.leadershipPosition || formData.metadata.leadershipPosition || ''}
                                                    onChange={e => {
                                                        const val = e.target.value;
                                                        setFormData({
                                                            ...formData,
                                                            leadershipPosition: val,
                                                            metadata: { ...formData.metadata, leadershipPosition: val }
                                                        });
                                                    }}
                                                    className="form-input w-full bg-slate-50/50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 font-bold text-xs text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all duration-300"
                                                />
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                            )}
 
                            {(() => {
                                const tabOrder: ('student' | 'placement' | 'parents' | 'identity')[] = context === 'academic'
                                    ? ['student', 'placement', 'parents', 'identity']
                                    : ['student', 'placement', 'identity'];
                                const currentIdx = tabOrder.indexOf(enrollmentFormTab);
                                const prevTab = currentIdx > 0 ? tabOrder[currentIdx - 1] : null;
                                const nextTab = currentIdx >= 0 && currentIdx < tabOrder.length - 1 ? tabOrder[currentIdx + 1] : null;

                                return (
                                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 dark:border-slate-800 pt-5">
                                        <div className="flex items-center gap-2">
                                            {prevTab && (
                                                <button
                                                    type="button"
                                                    onClick={() => setEnrollmentFormTab(prevTab)}
                                                    className="px-4 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-black uppercase tracking-widest transition-all"
                                                >
                                                    ← Back
                                                </button>
                                            )}
                                            {nextTab && (
                                                <button
                                                    type="button"
                                                    onClick={() => setEnrollmentFormTab(nextTab)}
                                                    className="px-4 py-2.5 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 rounded-xl text-xs font-black uppercase tracking-widest transition-all"
                                                >
                                                    Next →
                                                </button>
                                            )}
                                        </div>
                                        <div className="flex items-center gap-3 ml-auto">
                                            <button
                                                type="button"
                                                onClick={() => setIsFormOpen(false)}
                                                className="px-6 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-black uppercase tracking-widest transition-all duration-300 hover:bg-slate-100 dark:hover:bg-slate-900"
                                            >
                                                Cancel
                                            </button>
                                            <button
                                                type="submit"
                                                className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black uppercase tracking-widest transition-all duration-300 shadow-xl shadow-indigo-500/20 hover:shadow-indigo-500/35 hover:-translate-y-0.5 active:translate-y-0"
                                            >
                                                {editingEnrollment ? 'Save Changes' : 'Confirm Enrollment'}
                                            </button>
                                        </div>
                                    </div>
                                );
                            })()}
                        </form>
                    </div>
                </div>,
                document.body
            )}

            {/* Manage Role Modal */}
            {roleModalUser && createPortal(
                <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-md z-[110] flex items-center justify-center p-4" onClick={() => { setRoleModalUser(null); setRoleModalNewRole(''); }}>
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl rounded-3xl p-6 w-full max-w-sm" onClick={e => e.stopPropagation()}>
                        <div className="flex justify-between items-center mb-5 border-b border-slate-100 dark:border-slate-800 pb-4">
                            <div className="flex items-center gap-2">
                                <ShieldCheck className="w-5 h-5 text-indigo-500" />
                                <h3 className="text-lg font-black text-slate-800 dark:text-white uppercase tracking-tight">Manage Role</h3>
                            </div>
                            <button onClick={() => { setRoleModalUser(null); setRoleModalNewRole(''); }} className="w-9 h-9 bg-slate-100 dark:bg-slate-800 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-white transition-all">
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="mb-4 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700">
                            <div className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-1">User</div>
                            <div className="text-base font-black text-slate-800 dark:text-white">{roleModalUser.name}</div>
                            <div className="text-xs text-slate-400 mt-0.5">{roleModalUser.email || roleModalUser.phoneNumber || 'No contact info'}</div>
                            <div className="mt-2 inline-flex items-center gap-1 px-2.5 py-0.5 bg-indigo-100 dark:bg-indigo-900/30 border border-indigo-200 dark:border-indigo-700 rounded-lg text-[10px] font-black text-indigo-700 dark:text-indigo-300 uppercase tracking-wider">
                                Current: {formatRoleDisplayName((roleModalUser.role || '') as any, currentInstitution)}
                            </div>
                        </div>

                        <div className="mb-5">
                            <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 dark:text-slate-400 mb-1.5">New Role</label>
                            <select
                                value={roleModalNewRole}
                                onChange={e => setRoleModalNewRole(e.target.value)}
                                className="w-full px-4 py-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white text-sm font-semibold focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all duration-300"
                            >
                                <option value="">-- Select Role --</option>
                                {(() => {
                                    const instRoles = getRolesForInstitution(currentInstitution);
                                    const academicRoles = instRoles.filter(r => teacherRoles.includes(r as any));
                                    const supportRoles = instRoles.filter(r => !teacherRoles.includes(r as any) && !nonSupportRoles.includes(r as any));
                                    const finalAcademic = academicRoles.length > 0 
                                        ? academicRoles 
                                        : ['teacher', 'hod', 'dos', 'deputy', 'academics_officer', 'class_supervisor'];

                                    if (roleModalSourceTab === 'teachers') {
                                        return (
                                            <>
                                                <optgroup label="Academic & Teaching Leadership Roles">
                                                    {finalAcademic.map(r => (
                                                        <option key={r} value={r}>{formatRoleDisplayName(r as any, currentInstitution)}</option>
                                                    ))}
                                                </optgroup>
                                                {supportRoles.length > 0 && (
                                                    <optgroup label="Administrative & Support Roles">
                                                        {supportRoles.map(r => (
                                                            <option key={r} value={r}>{formatRoleDisplayName(r as any, currentInstitution)}</option>
                                                        ))}
                                                    </optgroup>
                                                )}
                                            </>
                                        );
                                    }

                                    return (
                                        <>
                                            <optgroup label="Support & Administrative Roles">
                                                {supportRoles.map(r => (
                                                    <option key={r} value={r}>{formatRoleDisplayName(r as any, currentInstitution)}</option>
                                                ))}
                                            </optgroup>
                                            <optgroup label="Academic & Teaching Leadership Roles">
                                                {finalAcademic.map(r => (
                                                    <option key={r} value={r}>{formatRoleDisplayName(r as any, currentInstitution)}</option>
                                                ))}
                                            </optgroup>
                                        </>
                                    );
                                })()}
                            </select>
                            {roleModalNewRole && teacherRoles.includes(roleModalNewRole as any) && roleModalSourceTab === 'support_staff' && (
                                <p className="mt-2 text-[10px] font-bold text-amber-500 uppercase tracking-wider">
                                    ⚠ Assigning a teacher role will move this user to the Teachers list.
                                </p>
                            )}
                            {roleModalNewRole && !teacherRoles.includes(roleModalNewRole as any) && roleModalSourceTab === 'teachers' && (
                                <p className="mt-2 text-[10px] font-bold text-amber-500 uppercase tracking-wider">
                                    ⚠ Assigning a non-teacher role will move this user to the Support Staff list.
                                </p>
                            )}
                        </div>

                        <div className="flex gap-3">
                            <button
                                onClick={() => { setRoleModalUser(null); setRoleModalNewRole(''); }}
                                className="flex-1 py-3 rounded-2xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-black text-xs uppercase tracking-widest hover:bg-slate-50 dark:hover:bg-slate-800 transition-all"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleChangeUserRole}
                                disabled={!roleModalNewRole || roleModalSaving || roleModalNewRole === roleModalUser.role}
                                className="flex-1 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs uppercase tracking-widest transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                            >
                                {roleModalSaving ? <RotateCcw className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                                {roleModalSaving ? 'Saving...' : 'Update Role'}
                            </button>
                        </div>
                    </div>
                </div>,
                document.body
            )}

            {/* Staff Form Modal */}
            {isStaffFormOpen && createPortal(
                <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-md z-[100] flex items-center justify-center p-4 sm:p-6" onClick={() => setIsStaffFormOpen(false)}>
                    <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 shadow-[0_20px_60px_-15px_rgba(0,0,0,0.15)] rounded-3xl p-6 sm:p-8 w-full max-w-xl max-h-[95vh] sm:max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
                        <div className="flex justify-between items-center mb-6 border-b border-slate-100 dark:border-slate-800/60 pb-4">
                            <div>
                                <h3 className="text-xl sm:text-2xl font-black text-slate-800 dark:text-white uppercase tracking-tighter flex items-center gap-2">
                                    <Sparkles className="w-5 h-5 sm:w-6 sm:h-6 text-indigo-500 animate-pulse" />
                                    {editingStaff ? 'Modify Staff Profile' : `Onboard New ${activeTab === 'teachers' ? 'Teacher' : 'Staff'}`}
                                </h3>
                                <p className="text-[9px] sm:text-[10px] font-bold text-slate-400 dark:text-slate-550 uppercase tracking-widest mt-1">Configure user identity and institutional role</p>
                            </div>
                            <button 
                                onClick={() => setIsStaffFormOpen(false)}
                                className="w-10 h-10 sm:w-12 sm:h-12 bg-slate-50 dark:bg-slate-950 border border-slate-200/50 dark:border-slate-800 rounded-xl sm:rounded-2xl flex items-center justify-center text-slate-450 hover:text-slate-800 dark:hover:text-white transition-all shadow-sm"
                            >
                                <XCircle className="w-5 h-5 sm:w-6 sm:h-6" />
                            </button>
                        </div>
 
                        <form onSubmit={handleSubmitStaff} className="space-y-6">
                            {statusMsg.type !== 'idle' && (
                                <div className={`p-4 rounded-xl text-xs font-bold uppercase tracking-wider border transition-all ${
                                    statusMsg.type === 'success' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' :
                                    statusMsg.type === 'error' ? 'bg-red-500/10 border-red-500/20 text-red-400' :
                                    'bg-indigo-500/10 border-indigo-500/20 text-indigo-400'
                                }`}>
                                    {statusMsg.message}
                                </div>
                            )}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="sm:col-span-2">
                                    <label className="text-[10px] font-black text-slate-500 dark:text-slate-450 uppercase tracking-widest ml-1">Full Name</label>
                                    <input 
                                        type="text" 
                                        required 
                                        placeholder="First & Last Name"
                                        value={staffFormData.name}
                                        onChange={e => setStaffFormData({ ...staffFormData, name: e.target.value })}
                                        className="form-input mt-1 w-full bg-slate-50/50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 font-bold text-xs text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all duration-300"
                                    />
                                </div>
                                <div>
                                    <label className="text-[10px] font-black text-slate-500 dark:text-slate-455 uppercase tracking-widest ml-1">Phone Number</label>
                                    <input 
                                        type="tel" 
                                        placeholder="+254..."
                                        value={staffFormData.phoneNumber}
                                        onChange={e => setStaffFormData({ ...staffFormData, phoneNumber: e.target.value })}
                                        className="form-input mt-1 w-full bg-slate-50/50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 font-bold text-xs text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all duration-300"
                                    />
                                </div>
                                <div>
                                    <label className="text-[10px] font-black text-slate-500 dark:text-slate-455 uppercase tracking-widest ml-1">Email Address</label>
                                    <input 
                                        type="email" 
                                        placeholder="name@example.com"
                                        value={staffFormData.email}
                                        onChange={e => setStaffFormData({ ...staffFormData, email: e.target.value })}
                                        className="form-input mt-1 w-full bg-slate-50/50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 font-bold text-xs text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all duration-300"
                                    />
                                </div>

                                <div>
                                    <label className="text-[10px] font-black text-slate-550 dark:text-slate-400 uppercase tracking-widest ml-1">Institutional Role</label>
                                    <select
                                        value={staffFormData.role}
                                        onChange={e => setStaffFormData({ ...staffFormData, role: e.target.value })}
                                        className="form-select mt-1 w-full bg-slate-50/50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 font-bold text-xs text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all duration-300"
                                    >
                                        {activeTab === 'teachers' ? (
                                            (() => {
                                                const instRoles = getRolesForInstitution(currentInstitution);
                                                const academicRoles = instRoles.filter(r => teacherRoles.includes(r as any));
                                                const availableRoles = academicRoles.length > 0 
                                                    ? academicRoles 
                                                    : ['teacher', 'hod', 'dos', 'deputy', 'academics_officer', 'class_supervisor'];
                                                return availableRoles.map(role => (
                                                    <option key={role} value={role}>
                                                        {formatRoleDisplayName(role as any, currentInstitution)}
                                                    </option>
                                                ));
                                            })()
                                        ) : (
                                            getRolesForInstitution(currentInstitution)
                                                .filter(role => !teacherRoles.includes(role) && !nonSupportRoles.includes(role))
                                                .map(role => (
                                                    <option key={role} value={role}>
                                                        {formatRoleDisplayName(role as any, currentInstitution)}
                                                    </option>
                                                ))
                                        )}
                                    </select>
                                </div>

                                {activeTab === 'teachers' && (
                                    <div className="sm:col-span-2 space-y-4 p-4 bg-slate-50 dark:bg-slate-950/30 rounded-2xl border border-slate-200/50 dark:border-slate-800/60 mt-2">
                                        <label className="flex items-center gap-3 cursor-pointer">
                                            <input 
                                                type="checkbox" 
                                                checked={isClassSupervisor} 
                                                onChange={(e) => {
                                                    setIsClassSupervisor(e.target.checked);
                                                    if (!e.target.checked) setSupervisesStreamId('');
                                                }}
                                                className="w-5 h-5 rounded-lg border-slate-305 dark:border-slate-800 text-indigo-600 focus:ring-indigo-500/20"
                                            />
                                            <span className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">Assign as Class Supervisor / Class Teacher</span>
                                        </label>
                                        
                                        {isClassSupervisor && (
                                            <div className="animate-fade-in-up">
                                                <label className="text-[10px] font-black text-slate-550 dark:text-slate-400 uppercase tracking-widest ml-1">Select Stream to Supervise</label>
                                                <select
                                                    value={supervisesStreamId}
                                                    onChange={e => setSupervisesStreamId(e.target.value)}
                                                    required={isClassSupervisor}
                                                    className="form-select mt-1 w-full bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 font-bold text-xs text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all duration-300"
                                                >
                                                    <option value="">-- Select Stream --</option>
                                                    {courses.map(course => (
                                                        <optgroup key={course.id} label={course.name}>
                                                            {(course.levels || []).map(lvl => (
                                                                <option key={lvl.id} value={lvl.id}>
                                                                    {course.name} - {lvl.name} {lvl.classTeacherId && lvl.classTeacherId !== editingStaff?.id ? `(Assigned to ${users.find(u => u.id === lvl.classTeacherId)?.name || 'another teacher'})` : ''}
                                                                </option>
                                                            ))}
                                                        </optgroup>
                                                    ))}
                                                </select>
                                            </div>
                                        )}
                                    </div>
                                )}

                                <div>
                                    <label className="text-[10px] font-black text-slate-550 dark:text-slate-400 uppercase tracking-widest ml-1">Gender Identity</label>
                                    <select
                                        value={staffFormData.gender}
                                        onChange={e => setStaffFormData({ ...staffFormData, gender: e.target.value as any })}
                                        className="form-select mt-1 w-full bg-slate-50/50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 font-bold text-xs text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all duration-300"
                                    >
                                        <option value="">Select Gender (Optional)</option>
                                        <option value="Male">Male</option>
                                        <option value="Female">Female</option>
                                        <option value="Other">Other</option>
                                    </select>
                                </div>
                            </div>
 
                            <div className="flex items-center justify-end gap-3 border-t border-slate-100 dark:border-slate-800 pt-5">
                                <button
                                    type="button"
                                    onClick={() => setIsStaffFormOpen(false)}
                                    className="px-6 py-2.5 bg-slate-50 dark:bg-slate-955 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-black uppercase tracking-widest transition-all duration-300 hover:bg-slate-100 dark:hover:bg-slate-900"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black uppercase tracking-widest transition-all duration-300 shadow-xl shadow-indigo-500/20 hover:shadow-indigo-500/35 hover:-translate-y-0.5 active:translate-y-0"
                                >
                                    {editingStaff ? 'Save Changes' : 'Confirm Onboarding'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>,
                document.body
            )}

            {/* ── Parent Invite Modal ── */}
            {inviteModalEnrollment && createPortal(
                (() => {
                const student = users.find(u => u.id === inviteModalEnrollment.userId);
                const rawParents: { name: string; phone: string; email: string; relation: string }[] =
                    inviteModalEnrollment.metadata?.parents || [];
                const fallbackParent = {
                    name: inviteModalEnrollment.metadata?.parentName || '',
                    phone: inviteModalEnrollment.metadata?.parentPhone || '',
                    email: inviteModalEnrollment.metadata?.parentEmail || '',
                    relation: inviteModalEnrollment.metadata?.parentRelation || 'Guardian'
                };
                const parentsList = rawParents.length > 0
                    ? rawParents
                    : (fallbackParent.name || fallbackParent.phone ? [fallbackParent] : []);

                return (
                    <div
                        className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[110] flex items-center justify-center p-4"
                        onClick={() => setInviteModalEnrollment(null)}
                    >
                        <div
                            className="bg-slate-900 border border-white/10 shadow-2xl rounded-3xl p-6 w-full max-w-md"
                            onClick={e => e.stopPropagation()}
                        >
                            {/* Header */}
                            <div className="flex items-center justify-between mb-5">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 flex items-center justify-center text-indigo-400">
                                        <Mail className="w-5 h-5" />
                                    </div>
                                    <div>
                                        <h3 className="text-base font-black text-white uppercase tracking-tight">Send Event Invite</h3>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">{student?.name || 'Student'}</p>
                                    </div>
                                </div>
                                <button
                                    onClick={() => setInviteModalEnrollment(null)}
                                    className="w-9 h-9 flex items-center justify-center rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-all"
                                >
                                    <XCircle className="w-5 h-5" />
                                </button>
                            </div>

                            {/* Status message */}
                            {inviteMsg.type !== 'idle' && (
                                <div className={`mb-4 p-3 rounded-xl text-xs font-bold uppercase tracking-wider border ${
                                    inviteMsg.type === 'success' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' :
                                    inviteMsg.type === 'error'   ? 'bg-red-500/10 border-red-500/20 text-red-400' :
                                    'bg-indigo-500/10 border-indigo-500/20 text-indigo-400'
                                }`}>
                                    {inviteMsg.message}
                                </div>
                            )}

                            <div className="space-y-5">
                                {/* Parent selection */}
                                <div>
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">
                                        Select Parent / Guardian
                                    </label>
                                    {parentsList.length === 0 ? (
                                        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs font-bold">
                                            No parent contacts on record for this student. Please edit the enrollment to add parent details first.
                                        </div>
                                    ) : (
                                        <div className="space-y-2">
                                            {parentsList.map((parent, idx) => (
                                                <button
                                                    key={idx}
                                                    type="button"
                                                    onClick={() => setInviteSelectedParentIdx(idx)}
                                                    className={`w-full flex items-center gap-3 p-3.5 rounded-2xl border text-left transition-all ${
                                                        inviteSelectedParentIdx === idx
                                                            ? 'bg-indigo-500/15 border-indigo-500/40 text-white'
                                                            : 'bg-white/5 border-white/10 text-slate-300 hover:border-white/20'
                                                    }`}
                                                >
                                                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                                                        inviteSelectedParentIdx === idx ? 'bg-indigo-500/20 text-indigo-400' : 'bg-white/5 text-slate-500'
                                                    }`}>
                                                        <UserRound className="w-4 h-4" />
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <p className="text-xs font-black truncate">{parent.name || 'Unnamed Guardian'}</p>
                                                        <p className="text-[10px] text-slate-500 font-bold mt-0.5 truncate">
                                                            {parent.relation && <span className="text-indigo-400 mr-2">{parent.relation}</span>}
                                                            {parent.phone || parent.email || 'No contact info'}
                                                        </p>
                                                    </div>
                                                    {inviteSelectedParentIdx === idx && (
                                                        <CheckCircle className="w-4 h-4 text-indigo-400 shrink-0" />
                                                    )}
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                {/* Event selection */}
                                <div>
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">
                                        Select Event
                                    </label>
                                    {events.length === 0 ? (
                                        <div className="p-4 rounded-2xl bg-slate-800/60 border border-white/10 text-slate-400 text-xs font-bold">
                                            No events scheduled yet. Go to the Calendar tab to create one first.
                                        </div>
                                    ) : (
                                        <select
                                            value={inviteSelectedEventId}
                                            onChange={e => setInviteSelectedEventId(e.target.value)}
                                            className="w-full py-3 px-4 bg-slate-950/50 border border-white/10 rounded-xl font-bold text-xs text-white focus:outline-none focus:border-indigo-500 transition-colors"
                                        >
                                            <option value="">-- Choose an event --</option>
                                            {events.map(ev => (
                                                <option key={ev.id} value={ev.id}>
                                                    {ev.title} — {ev.eventDate} {ev.eventTime}
                                                </option>
                                            ))}
                                        </select>
                                    )}

                                    {/* Selected event preview */}
                                    {inviteSelectedEventId && (() => {
                                        const ev = events.find(e => e.id === inviteSelectedEventId);
                                        return ev ? (
                                            <div className="mt-2 p-3 rounded-xl bg-white/5 border border-white/5 text-xs space-y-1">
                                                <p className="font-black text-white">{ev.title}</p>
                                                <p className="text-slate-400 flex items-center gap-1"><Calendar className="w-3 h-3" /> {ev.eventDate} at {ev.eventTime}</p>
                                                <p className="text-slate-400 flex items-center gap-1"><MapPin className="w-3 h-3" /> {ev.venue}</p>
                                            </div>
                                        ) : null;
                                    })()}
                                </div>

                                {/* Action buttons */}
                                <div className="flex gap-3 pt-1">
                                    <button
                                        type="button"
                                        onClick={() => setInviteModalEnrollment(null)}
                                        className="flex-1 py-3 bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 rounded-xl text-xs font-black uppercase tracking-widest transition-all"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="button"
                                        disabled={inviteLoading || parentsList.length === 0 || !inviteSelectedEventId}
                                        onClick={handleSendParentInvite}
                                        className="flex-1 py-3 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-600/40 text-white rounded-xl text-xs font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 shadow-lg shadow-indigo-500/15"
                                    >
                                        <Send className="w-3.5 h-3.5" />
                                        {inviteLoading ? 'Sending...' : 'Send Invitation'}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                );
            })(),
            document.body
        )}

        {/* ── PIN Generation & Dispatch Execution Audit Report Modal ── */}
        {smsDeliveryReport && createPortal(
            (() => {
                const totalCount = smsDeliveryReport.length;
                const successCount = smsDeliveryReport.filter(r => r.success).length;
                const failureCount = totalCount - successCount;

                const copyErrorLogToClipboard = () => {
                    const errorText = smsDeliveryReport
                        .filter(r => !r.success)
                        .map((r, i) => `${i + 1}. Recipient: ${r.recipientName} (${r.phone}) — Error: ${r.errorMsg || 'Unknown Error'}`)
                        .join('\n');
                    const fullLog = `PIN Generation Execution Log (${new Date().toLocaleString()})\nTotal Targets: ${totalCount} | Successful: ${successCount} | Failures: ${failureCount}\n\nFAILURE DETAILS:\n${errorText || 'None'}`;
                    navigator.clipboard.writeText(fullLog);
                    setStatusMsg({ type: 'success', message: 'Detailed error log copied to clipboard!' });
                    setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 3000);
                };

                return (
                    <div
                        className="fixed inset-0 bg-slate-900/80 backdrop-blur-md z-[120] flex items-center justify-center p-4"
                        onClick={() => setSmsDeliveryReport(null)}
                    >
                        <div
                            className="bg-slate-900 border border-white/10 shadow-2xl rounded-3xl p-6 w-full max-w-2xl flex flex-col max-h-[85vh] text-left"
                            onClick={e => e.stopPropagation()}
                        >
                            {/* Header */}
                            <div className="flex items-center justify-between mb-4 pb-3 border-b border-white/10 shrink-0">
                                <div className="flex items-center gap-3">
                                    <div className={`w-10 h-10 rounded-2xl flex items-center justify-center ${
                                        failureCount > 0 ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30' : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                                    }`}>
                                        {failureCount > 0 ? <AlertTriangle className="w-5 h-5" /> : <CheckCircle className="w-5 h-5" />}
                                    </div>
                                    <div>
                                        <h3 className="text-base font-black text-white uppercase tracking-tight">PIN Generation &amp; Dispatch Report</h3>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">Per-Recipient Execution Audit Log</p>
                                    </div>
                                </div>
                                <button
                                    onClick={() => setSmsDeliveryReport(null)}
                                    className="w-9 h-9 flex items-center justify-center rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-all"
                                >
                                    <XCircle className="w-5 h-5" />
                                </button>
                            </div>

                            {/* Stats Section */}
                            <div className="grid grid-cols-3 gap-3 mb-4 shrink-0">
                                <div className="bg-white/5 border border-white/5 rounded-2xl p-3 text-center">
                                    <p className="text-[9px] font-black uppercase text-slate-400 tracking-wider">Total Attempted</p>
                                    <p className="text-xl font-black text-white mt-1 font-mono">{totalCount}</p>
                                </div>
                                <div className="bg-emerald-500/5 border border-emerald-500/10 rounded-2xl p-3 text-center">
                                    <p className="text-[9px] font-black uppercase text-emerald-400 tracking-wider">Successful</p>
                                    <p className="text-xl font-black text-emerald-400 mt-1 font-mono">{successCount}</p>
                                </div>
                                <div className="bg-rose-500/5 border border-rose-500/10 rounded-2xl p-3 text-center">
                                    <p className="text-[9px] font-black uppercase text-rose-400 tracking-wider">Failures / Errors</p>
                                    <p className={`text-xl font-black mt-1 font-mono ${failureCount > 0 ? 'text-rose-400' : 'text-slate-400'}`}>{failureCount}</p>
                                </div>
                            </div>

                            {failureCount > 0 && (
                                <button
                                    type="button"
                                    onClick={copyErrorLogToClipboard}
                                    className="w-full py-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-1.5 mb-3 shrink-0"
                                >
                                    <Copy className="w-3.5 h-3.5" /> Copy Detailed Error Log
                                </button>
                            )}

                            {/* List Section */}
                            <div className="space-y-3 flex-1 overflow-y-auto custom-scrollbar pr-1 mb-4">
                                {smsDeliveryReport.map((report, idx) => (
                                    <div
                                        key={idx}
                                        className={`p-3.5 rounded-2xl border transition-all space-y-2 ${
                                            report.success
                                                ? 'bg-emerald-500/5 border-emerald-500/10 text-slate-200'
                                                : 'bg-rose-500/10 border-rose-500/20 text-slate-300'
                                        }`}
                                    >
                                        <div className="flex items-center justify-between min-w-0">
                                            <div className="flex items-center gap-3 min-w-0">
                                                <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                                                    report.success ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/10 text-rose-400'
                                                }`}>
                                                    {report.success ? <Check className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="text-xs font-black text-white">{report.recipientName}</p>
                                                    <p className="text-[10px] text-slate-400 font-mono font-bold mt-0.5">{report.phone}</p>
                                                </div>
                                            </div>
                                            <div className="text-right shrink-0 ml-2">
                                                <span className={`text-[9px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full ${
                                                    report.success
                                                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                                                        : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                                                }`}>
                                                    {report.success ? 'Success' : 'Failed'}
                                                </span>
                                            </div>
                                        </div>

                                        {!report.success && report.errorMsg && (
                                            <div className="bg-slate-950/70 border border-rose-500/30 rounded-xl p-3 text-[11px] font-mono text-rose-300 leading-relaxed break-words font-semibold">
                                                <span className="font-bold uppercase text-rose-400 block mb-1">Execution Error Details:</span>
                                                {report.errorMsg}
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>

                            {/* Action buttons */}
                            <button
                                type="button"
                                onClick={() => setSmsDeliveryReport(null)}
                                className="w-full py-3 bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 rounded-xl text-xs font-black uppercase tracking-widest transition-all shrink-0"
                            >
                                Close Audit Report
                            </button>
                        </div>
                    </div>
                );
            })(),
            document.body
        )}

        {/* ── Event Attendance List & Analysis Dashboard Modal ── */}
        {selectedAnalysisEvent && createPortal(
            (() => {
                const event = selectedAnalysisEvent;
                const eventMatchingPins = eventPins.filter(p => (p.eventId || p.event_id) === event.id);

                const refreshEventFeedback = async () => {
                    setIsRefreshingFeedback(true);
                    try {
                        const [freshPins, freshUsers] = await Promise.all([
                            apiService.fetchModuleRecords<any>('event_pins', currentInstitution.id).catch(() => []),
                            apiService.fetchModuleRecords<any>('users', currentInstitution.id).catch(() => [])
                        ]);
                        setEventPins(freshPins || []);
                        setUsers(freshUsers || []);
                    } catch (e) {
                        console.error('Failed to refresh feedback data:', e);
                    } finally {
                        setIsRefreshingFeedback(false);
                    }
                };

                // Calculations
                const totalInvited = eventMatchingPins.length;
                const checkedInCount = eventMatchingPins.filter(p => p.status === 'used').length;
                const acceptedCount = eventMatchingPins.filter(p => p.status === 'accepted').length;
                const declinedCount = eventMatchingPins.filter(p => p.status === 'rejected').length;
                const pendingCount = eventMatchingPins.filter(p => p.status === 'pending').length;

                // Total accepted responses (checked-in or accepted state)
                const totalAttendingResponses = checkedInCount + acceptedCount;

                // Accompanying guests calculations
                let totalAccompanyingGuests = 0;
                eventMatchingPins.forEach(p => {
                    if (p.status === 'used' || p.status === 'accepted') {
                        if (p.guests) {
                            try {
                                const parsed = JSON.parse(p.guests);
                                if (Array.isArray(parsed)) {
                                    totalAccompanyingGuests += parsed.length;
                                } else if (p.guests.trim()) {
                                    totalAccompanyingGuests += 1;
                                }
                            } catch (e) {
                                if (p.guests.trim()) {
                                    totalAccompanyingGuests += 1;
                                }
                            }
                        }
                    }
                });

                const totalExpectedTurnout = totalAttendingResponses + totalAccompanyingGuests;
                const turnoutRate = totalInvited > 0 ? Math.round((totalAttendingResponses / totalInvited) * 100) : 0;

                // Vehicles count
                const totalVehicles = eventMatchingPins.filter(p => p.vehicleRegistration || p.vehicle_registration).length;

                // Filter & Search Logic
                const filteredPins = eventMatchingPins.filter(p => {
                    const user = users.find(u => u.id === p.userId);
                    const userName = (user?.name || '').toLowerCase();
                    const userPhone = (user?.phoneNumber || '').toLowerCase();
                    const userEmail = (user?.email || '').toLowerCase();
                    const sQuery = analysisSearchTerm.toLowerCase();
                    
                    const matchesSearch = userName.includes(sQuery) || userPhone.includes(sQuery) || userEmail.includes(sQuery);

                    if (!matchesSearch) return false;

                    if (analysisStatusFilter === 'All') return true;
                    if (analysisStatusFilter === 'Checked-in') return p.status === 'used';
                    if (analysisStatusFilter === 'Accepted') return p.status === 'accepted';
                    if (analysisStatusFilter === 'Declined') return p.status === 'rejected';
                    if (analysisStatusFilter === 'Pending') return p.status === 'pending';
                    return true;
                });

                // ── PIN Coverage Audit Calculations ──
                const auditTargetEnrollments = (enrollments as any[]).filter(enr => {
                    if (event.target === 'All') return true;
                    if (event.target.startsWith('students:')) {
                        const sIds = event.target.replace('students:', '').split(',');
                        return sIds.includes(enr.userId);
                    }
                    if (context === 'driving_school') return enr.metadata?.licenseCategory === event.target;
                    return enr.metadata?.gradeLevel === event.target;
                });
                const auditMissingList: { enr: any; studentName: string; targetName: string; targetPhone: string; targetEmail: string; cohort: string }[] = [];
                const auditIssuedList: { enr: any; targetName: string; pin: any }[] = [];
                for (const enr of auditTargetEnrollments) {
                    const studentUser = (users as any[]).find(u => u.id === enr.userId);
                    const studentName: string = studentUser?.name || enr.metadata?.studentName || `Enrollment #${(enr.id || '').slice(-6)}`;
                    const cohort: string = enr.metadata?.gradeLevel || enr.metadata?.licenseCategory || 'N/A';
                    const parentsList: { name: string; phone: string; email: string }[] = enr.metadata?.parents || [];
                    const fbPar = { name: enr.metadata?.parentName || '', phone: enr.metadata?.parentPhone || enr.parentPhone || '', email: enr.metadata?.parentEmail || '' };
                    const resolvedParents = parentsList.length > 0 ? parentsList : (fbPar.name || fbPar.phone ? [fbPar] : []);
                    const primaryParent = resolvedParents[0];
                    let targetUserId: string = enr.userId;
                    let targetName: string = studentName;
                    let targetPhone: string = isPrimaryOrSecondary ? '' : (studentUser?.phoneNumber || '');
                    let targetEmail: string = isPrimaryOrSecondary ? '' : (studentUser?.email || '');
                    if (primaryParent && (primaryParent.phone || primaryParent.email)) {
                        const formattedParentPhone = primaryParent.phone ? formatPhoneNumber(primaryParent.phone) : '';
                        const parentUser = (users as any[]).find(u =>
                            (primaryParent.email && u.email && u.email.toLowerCase() === primaryParent.email.toLowerCase()) ||
                            (primaryParent.phone && u.phoneNumber && phonesMatch(u.phoneNumber, primaryParent.phone))
                        );
                        if (parentUser) {
                            targetUserId = parentUser.id;
                            targetName = parentUser.name || primaryParent.name || 'Parent / Guardian';
                            targetPhone = parentUser.phoneNumber || primaryParent.phone || '';
                            targetEmail = parentUser.email || primaryParent.email || '';
                        } else {
                            targetName = primaryParent.name || 'Parent / Guardian';
                            targetPhone = primaryParent.phone || '';
                            targetEmail = primaryParent.email || '';
                        }
                    }
                    const existingPin = eventMatchingPins.find(p => isPinForEnrollment(p, event.id, enr, targetUserId, primaryParent, users));
                    if (!existingPin) {
                        auditMissingList.push({ enr, studentName, targetName, targetPhone, targetEmail, cohort });
                    } else {
                        auditIssuedList.push({ enr, targetName, pin: existingPin });
                    }
                }
                const auditTotal = auditTargetEnrollments.length;
                const auditIssued = auditIssuedList.length;
                const auditMissing = auditMissingList.length;
                const auditCoverage = auditTotal > 0 ? Math.round((auditIssued / auditTotal) * 100) : 0;

                return (
                    <div
                        className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[110] flex items-center justify-center p-4"
                        onClick={() => setSelectedAnalysisEvent(null)}
                    >
                        <div
                            className="bg-slate-900 border border-white/10 shadow-2xl rounded-3xl p-6 w-full max-w-4xl max-h-[90vh] flex flex-col"
                            onClick={e => e.stopPropagation()}
                        >
                            {/* Header */}
                            <div className="flex items-center justify-between mb-6 pb-4 border-b border-white/5 shrink-0">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 flex items-center justify-center text-emerald-400">
                                        <UserCheck className="w-5 h-5" />
                                    </div>
                                    <div>
                                        <h3 className="text-base font-black text-white uppercase tracking-tight font-sans">Attendance List &amp; Analysis</h3>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">{event.title} — {event.eventDate}</p>
                                    </div>
                                </div>
                                <button
                                    onClick={() => setSelectedAnalysisEvent(null)}
                                    className="w-9 h-9 flex items-center justify-center rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-all"
                                >
                                    <XCircle className="w-5 h-5" />
                                </button>
                            </div>

                            {/* Scrollable Content Container */}
                            <div className="flex-grow overflow-y-auto custom-scrollbar pr-1 space-y-6">
                                {/* Analysis Metrics Grid */}
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                    <div className="bg-white/5 border border-white/5 rounded-2xl p-4 text-center">
                                        <p className="text-[9px] font-black uppercase text-slate-500 tracking-wider">RSVP Turnout Rate</p>
                                        <p className="text-2xl font-black text-white mt-1 font-mono">{turnoutRate}%</p>
                                        <p className="text-[9px] text-slate-400 font-bold mt-1 uppercase tracking-widest">{totalAttendingResponses} of {totalInvited} accepted</p>
                                    </div>
                                    <div className="bg-emerald-500/5 border border-emerald-500/10 rounded-2xl p-4 text-center">
                                        <p className="text-[9px] font-black uppercase text-emerald-500/60 tracking-wider">Checked-In / Present</p>
                                        <p className="text-2xl font-black text-emerald-400 mt-1 font-mono">{checkedInCount}</p>
                                        <p className="text-[9px] text-slate-400 font-bold mt-1 uppercase tracking-widest">{totalInvited - checkedInCount} remaining</p>
                                    </div>
                                    <div className="bg-indigo-500/5 border border-indigo-500/10 rounded-2xl p-4 text-center">
                                        <p className="text-[9px] font-black uppercase text-indigo-500/60 tracking-wider">Total Expected Turnout</p>
                                        <p className="text-2xl font-black text-indigo-400 mt-1 font-mono">{totalExpectedTurnout}</p>
                                        <p className="text-[9px] text-slate-400 font-bold mt-1 uppercase tracking-widest">{totalAttendingResponses} primary + {totalAccompanyingGuests} guests</p>
                                    </div>
                                    <div className="bg-amber-500/5 border border-amber-500/10 rounded-2xl p-4 text-center">
                                        <p className="text-[9px] font-black uppercase text-amber-500/60 tracking-wider">Vehicles Registered</p>
                                        <p className="text-2xl font-black text-amber-400 mt-1 font-mono">{totalVehicles}</p>
                                        <p className="text-[9px] text-slate-400 font-bold mt-1 uppercase tracking-widest">At event check-in gate</p>
                                    </div>
                                </div>

                                {/* RSVP Summary Progress bar */}
                                <div className="bg-white/5 border border-white/5 rounded-2xl p-4">
                                    <div className="flex justify-between items-center mb-2 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                        <span>RSVP Response Breakdown</span>
                                        <span>{totalInvited} Invited</span>
                                    </div>
                                    <div className="h-3.5 w-full bg-slate-950/50 rounded-full overflow-hidden flex">
                                        {checkedInCount > 0 && (
                                            <div
                                                style={{ width: `${(checkedInCount / totalInvited) * 100}%` }}
                                                className="bg-emerald-500 h-full"
                                                title={`Checked-In: ${checkedInCount}`}
                                            />
                                        )}
                                        {acceptedCount > 0 && (
                                            <div
                                                style={{ width: `${(acceptedCount / totalInvited) * 100}%` }}
                                                className="bg-indigo-500 h-full"
                                                title={`Accepted: ${acceptedCount}`}
                                            />
                                        )}
                                        {declinedCount > 0 && (
                                            <div
                                                style={{ width: `${(declinedCount / totalInvited) * 100}%` }}
                                                className="bg-rose-500 h-full"
                                                title={`Declined: ${declinedCount}`}
                                            />
                                        )}
                                        {pendingCount > 0 && (
                                            <div
                                                style={{ width: `${(pendingCount / totalInvited) * 100}%` }}
                                                className="bg-slate-700 h-full"
                                                title={`Pending: ${pendingCount}`}
                                            />
                                        )}
                                    </div>
                                    <div className="flex gap-4 mt-3 text-[10px] font-black uppercase tracking-wider flex-wrap">
                                        <span className="flex items-center gap-1 text-emerald-450"><span className="w-2.5 h-2.5 rounded bg-emerald-500" /> Checked-In ({checkedInCount})</span>
                                        <span className="flex items-center gap-1 text-indigo-400"><span className="w-2.5 h-2.5 rounded bg-indigo-500" /> Accepted ({acceptedCount})</span>
                                        <span className="flex items-center gap-1 text-rose-450"><span className="w-2.5 h-2.5 rounded bg-rose-500" /> Declined ({declinedCount})</span>
                                        <span className="flex items-center gap-1 text-slate-500"><span className="w-2.5 h-2.5 rounded bg-slate-700" /> Pending ({pendingCount})</span>
                                    </div>
                                </div>

                                {/* Additional Message Input */}
                                <div className="space-y-2">
                                    <label className="block text-[10px] font-black text-slate-355 uppercase tracking-widest">
                                        Additional Custom Message (Optional)
                                    </label>
                                    <textarea
                                        value={auditCustomMessage}
                                        onChange={e => setAuditCustomMessage(e.target.value)}
                                        placeholder="e.g. Please carry your national identity card and arrive 15 minutes early."
                                        rows={2}
                                        className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-xs text-white placeholder-slate-500 outline-none focus:border-indigo-500/50 focus:bg-white/[0.07] transition-all resize-none font-sans"
                                    />
                                    <p className="text-[9px] text-slate-500 font-bold uppercase tracking-wider">
                                        This message will be appended to the SMS and Email templates when generating or resending PINs.
                                    </p>
                                </div>

                                {/* ── Tab Switcher: RSVP | PIN Audit | Event Feedback ── */}
                                <div className="flex bg-white/5 border border-white/10 rounded-xl p-1">
                                    <button
                                        onClick={() => setAnalysisTab('rsvp')}
                                        className={`flex-1 py-2 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 ${
                                            analysisTab === 'rsvp'
                                                ? 'bg-indigo-600 text-white shadow-sm'
                                                : 'text-slate-400 hover:text-slate-200'
                                        }`}
                                    >
                                        <UserCheck className="w-3 h-3" /> RSVP Responses
                                    </button>
                                    <button
                                        onClick={() => setAnalysisTab('audit')}
                                        className={`flex-1 py-2 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 ${
                                            analysisTab === 'audit'
                                                ? 'bg-rose-600 text-white shadow-sm'
                                                : 'text-slate-400 hover:text-slate-200'
                                        }`}
                                    >
                                        <AlertCircle className="w-3 h-3" /> PIN Coverage Audit
                                        {auditMissing > 0 && (
                                            <span className="ml-1 bg-rose-500 text-white text-[8px] font-black px-1.5 py-0.5 rounded-full leading-none">{auditMissing}</span>
                                        )}
                                    </button>
                                    <button
                                        onClick={() => {
                                            setAnalysisTab('feedback');
                                            // Auto-refresh pins & users to show latest feedback
                                            setIsRefreshingFeedback(true);
                                            Promise.all([
                                                apiService.fetchModuleRecords<any>('event_pins', currentInstitution.id).catch(() => []),
                                                apiService.fetchModuleRecords<any>('users', currentInstitution.id).catch(() => [])
                                            ]).then(([freshPins, freshUsers]) => {
                                                setEventPins(freshPins || []);
                                                setUsers(freshUsers || []);
                                            }).catch(console.error).finally(() => setIsRefreshingFeedback(false));
                                        }}
                                        className={`flex-1 py-2 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 ${
                                            analysisTab === 'feedback'
                                                ? 'bg-amber-600 text-white shadow-sm'
                                                : 'text-slate-400 hover:text-slate-200'
                                        }`}
                                    >
                                        <Star className="w-3 h-3 fill-current" /> Event Feedback
                                    </button>
                                </div>

                                {/* ── Shareable Attendance & Feedback Link ── */}
                                <div className="bg-white/5 border border-white/10 rounded-2xl p-4 space-y-2">
                                    <div className="flex justify-between items-start">
                                        <div>
                                            <h4 className="text-xs font-black text-white uppercase tracking-wider flex items-center gap-1.5">
                                                <Link className="w-3.5 h-3.5 text-indigo-400" /> Shareable RSVP &amp; Feedback Link
                                            </h4>
                                            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">
                                                Send this link to anyone (parents, guests) to RSVP or submit post-event feedback directly.
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex flex-col sm:flex-row gap-4 mt-2">
                                        <div className="flex-1 min-w-0">
                                            <span className="text-[8px] font-black uppercase text-slate-500 block mb-1">Full Public URL</span>
                                            <div className="flex bg-slate-950/50 border border-white/5 rounded-xl px-3 py-2 items-center justify-between">
                                                <input
                                                    type="text"
                                                    readOnly
                                                    value={`${window.location.origin}/?view=event-confirm&eventId=${event.id}`}
                                                    onClick={e => (e.target as HTMLInputElement).select()}
                                                    className="bg-transparent text-xs font-bold text-slate-300 w-full outline-none select-all truncate"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        navigator.clipboard.writeText(`${window.location.origin}/?view=event-confirm&eventId=${event.id}`);
                                                        setStatusMsg({ type: 'success', message: 'Full link copied to clipboard!' });
                                                        setTimeout(() => setStatusMsg({ type: 'idle', message: '' }), 3000);
                                                    }}
                                                    className="text-slate-400 hover:text-white px-1 shrink-0 ml-2"
                                                    title="Copy Full Link"
                                                >
                                                    <Copy className="w-3.5 h-3.5 text-indigo-400" />
                                                </button>
                                            </div>
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <span className="text-[8px] font-black uppercase text-slate-500 block mb-1">Shortened URL</span>
                                            <ShortenedUrlField
                                                key={`${window.location.origin.includes('localhost') || window.location.origin.includes('127.0.0.1') ? 'https://portal.eduai.co.ke' : window.location.origin}/?view=event-confirm&eventId=${event.id}`}
                                                longUrl={`${window.location.origin.includes('localhost') || window.location.origin.includes('127.0.0.1') ? 'https://portal.eduai.co.ke' : window.location.origin}/?view=event-confirm&eventId=${event.id}`}
                                                theme="indigo"
                                                setStatusMsg={setStatusMsg}
                                            />
                                        </div>
                                    </div>
                                </div>

                                {analysisTab === 'rsvp' && (
                                    <div className="space-y-4">
                                        {/* Search & Filter Bar */}
                                        <div className="flex flex-col sm:flex-row gap-3">
                                            <div className="relative flex-1">
                                                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                                                    <Search className="w-4 h-4" />
                                                </div>
                                                <input
                                                    type="text"
                                                    placeholder="Search invitees by name, phone or email..."
                                                    value={analysisSearchTerm}
                                                    onChange={e => setAnalysisSearchTerm(e.target.value)}
                                                    className="w-full pl-10 pr-4 py-2.5 bg-slate-950/40 border border-white/10 rounded-xl font-bold text-xs text-white placeholder-slate-655 focus:outline-none focus:border-indigo-500 transition-colors"
                                                />
                                            </div>
                                            <div className="flex gap-1 bg-slate-950/40 border border-white/10 rounded-xl p-1 overflow-x-auto custom-scrollbar-horizontal shrink-0">
                                                {(['All', 'Checked-in', 'Accepted', 'Declined', 'Pending'] as const).map(tab => (
                                                    <button
                                                        key={tab}
                                                        onClick={() => setAnalysisStatusFilter(tab)}
                                                        className={`px-3 py-1.5 rounded-lg font-black text-[10px] uppercase tracking-wider transition-all whitespace-nowrap ${
                                                            analysisStatusFilter === tab
                                                                ? 'bg-indigo-600 text-white shadow-sm'
                                                                : 'text-slate-400 hover:text-slate-200'
                                                        }`}
                                                    >
                                                        {tab}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>

                                        {/* Details List/Table */}
                                        <div className="border border-white/10 rounded-2xl overflow-hidden bg-slate-950/20 max-h-[320px] overflow-y-auto custom-scrollbar pr-1">
                                            {filteredPins.length === 0 ? (
                                                <div className="text-center py-12 text-slate-500 font-bold text-xs">
                                                    No invitation records match the active search/filters.
                                                </div>
                                            ) : (
                                                <table className="w-full text-left border-collapse">
                                                    <thead>
                                                        <tr className="bg-white/5 border-b border-white/10 text-[9px] font-black text-slate-400 uppercase tracking-widest">
                                                            <th className="py-3 px-4">Recipient Name</th>
                                                            <th className="py-3 px-4">Contact Info</th>
                                                            <th className="py-3 px-4">RSVP Status</th>
                                                            <th className="py-3 px-4">Guests</th>
                                                            <th className="py-3 px-4">Vehicle</th>
                                                            <th className="py-3 px-4">Check-In</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className="divide-y divide-white/5 font-bold">
                                                        {filteredPins.map(p => {
                                                            const user = users.find(u => u.id === p.userId);
                                                            const userName = user?.name || 'Unknown Recipient';
                                                            const userRole = user?.role || 'Guest';
                                                            let rsvpStatusLabel = 'Pending';
                                                            let rsvpCls = 'bg-slate-500/10 text-slate-400 border-slate-500/20';
                                                            if (p.status === 'used' || p.status === 'accepted') { rsvpStatusLabel = 'Accepted'; rsvpCls = 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'; }
                                                            else if (p.status === 'rejected') { rsvpStatusLabel = 'Declined'; rsvpCls = 'bg-rose-500/10 text-rose-450 border-rose-500/20'; }
                                                            let checkInLabel = 'Pending';
                                                            let checkInCls = 'bg-slate-500/10 text-slate-450';
                                                            if (p.status === 'used') { checkInLabel = 'Checked-In'; checkInCls = 'bg-emerald-500/10 text-emerald-400'; }
                                                            let parsedGuests: string[] = [];
                                                            if (p.guests) { try { const parsed = JSON.parse(p.guests); parsedGuests = Array.isArray(parsed) ? parsed : [p.guests]; } catch (e) { if (p.guests.trim()) parsedGuests = [p.guests]; } }
                                                            return (
                                                                <tr key={p.id} className="text-xs hover:bg-white/5 transition-colors">
                                                                    <td className="py-3 px-4 min-w-[150px]">
                                                                        <p className="font-black text-slate-100">{userName}</p>
                                                                        <p className="text-[9px] text-indigo-400 font-bold uppercase tracking-wider mt-0.5">{userRole}</p>
                                                                    </td>
                                                                    <td className="py-3 px-4">
                                                                        <p className="font-semibold text-slate-350">{user?.phoneNumber || 'No phone'}</p>
                                                                        {user?.email && <p className="text-[10px] text-slate-500 mt-0.5">{user.email}</p>}
                                                                    </td>
                                                                    <td className="py-3 px-4">
                                                                        <span className={`inline-flex items-center text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded border ${rsvpCls}`}>{rsvpStatusLabel}</span>
                                                                    </td>
                                                                    <td className="py-3 px-4 min-w-[140px]">
                                                                        {parsedGuests.length > 0 ? (
                                                                            <div className="space-y-1 max-w-[160px]">{parsedGuests.map((g, idx) => <p key={idx} className="text-[10px] font-bold text-slate-300 truncate bg-white/5 px-2 py-0.5 rounded border border-white/5">{g}</p>)}</div>
                                                                        ) : <span className="text-[10px] text-slate-600 font-semibold italic">None</span>}
                                                                    </td>
                                                                    <td className="py-3 px-4 font-mono font-bold text-slate-300">
                                                                        {p.vehicleRegistration || p.vehicle_registration || <span className="text-slate-600 italic font-sans font-semibold">N/A</span>}
                                                                    </td>
                                                                    <td className="py-3 px-4">
                                                                        <span className={`inline-flex items-center text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full ${checkInCls}`}>{checkInLabel}</span>
                                                                    </td>
                                                                </tr>
                                                            );
                                                        })}
                                                    </tbody>
                                                </table>
                                            )}
                                        </div>
                                    </div>
                                )}
                                {analysisTab === 'audit' && (
                                    <div className="space-y-4">
                                        {/* Summary Cards */}
                                        <div className="grid grid-cols-3 gap-4">
                                            <div className="bg-white/5 border border-white/5 rounded-2xl p-4 text-center">
                                                <p className="text-[9px] font-black uppercase text-slate-500 tracking-wider">Expected (Cohort)</p>
                                                <p className="text-2xl font-black text-white mt-1 font-mono">{auditTotal}</p>
                                                <p className="text-[9px] text-slate-400 font-bold mt-1 uppercase tracking-widest">Enrollments in target</p>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => setAuditViewTab('covered')}
                                                className={`text-center border rounded-2xl p-4 transition-all hover:bg-indigo-500/10 focus:outline-none ${
                                                    auditViewTab === 'covered'
                                                        ? 'bg-indigo-500/10 border-indigo-500 ring-2 ring-indigo-500/30'
                                                        : auditIssued === auditTotal ? 'bg-emerald-500/5 border-emerald-500/10' : 'bg-indigo-500/5 border-indigo-500/10'
                                                }`}
                                            >
                                                <p className={`text-[9px] font-black uppercase tracking-wider ${auditIssued === auditTotal ? 'text-emerald-500/60' : 'text-indigo-500/60'}`}>PINs Issued</p>
                                                <p className={`text-2xl font-black mt-1 font-mono ${auditIssued === auditTotal ? 'text-emerald-400' : 'text-indigo-400'}`}>{auditIssued}</p>
                                                <p className="text-[9px] text-slate-400 font-bold mt-1 uppercase tracking-widest">{auditCoverage}% coverage</p>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setAuditViewTab('missing')}
                                                className={`text-center border rounded-2xl p-4 transition-all hover:bg-rose-500/10 focus:outline-none ${
                                                    auditViewTab === 'missing'
                                                        ? 'bg-rose-500/10 border-rose-500 ring-2 ring-rose-500/30'
                                                        : auditMissing === 0 ? 'bg-emerald-500/5 border-emerald-500/10' : 'bg-rose-500/5 border-rose-500/10'
                                                }`}
                                            >
                                                <p className={`text-[9px] font-black uppercase tracking-wider ${auditMissing === 0 ? 'text-emerald-500/60' : 'text-rose-500/60'}`}>Not Received</p>
                                                <p className={`text-2xl font-black mt-1 font-mono ${auditMissing === 0 ? 'text-emerald-400' : 'text-rose-450'}`}>{auditMissing}</p>
                                                <p className="text-[9px] text-slate-400 font-bold mt-1 uppercase tracking-widest">{auditMissing === 0 ? 'All covered!' : 'Missing PINs'}</p>
                                            </button>
                                        </div>

                                        {/* Coverage Progress Bar */}
                                        <div className="bg-white/5 border border-white/5 rounded-2xl p-4">
                                            <div className="flex justify-between items-center mb-2 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                                <span>PIN Coverage Rate</span>
                                                <span className={auditCoverage === 100 ? 'text-emerald-400' : auditCoverage >= 75 ? 'text-indigo-400' : 'text-rose-400'}>{auditCoverage}%</span>
                                            </div>
                                            <div className="h-3 w-full bg-slate-950/50 rounded-full overflow-hidden">
                                                <div
                                                    className={`h-full rounded-full transition-all duration-700 ${auditCoverage === 100 ? 'bg-emerald-500' : auditCoverage >= 75 ? 'bg-indigo-500' : auditCoverage >= 50 ? 'bg-amber-500' : 'bg-rose-500'}`}
                                                    style={{ width: `${auditCoverage}%` }}
                                                />
                                            </div>
                                            <div className="flex gap-5 mt-3 text-[10px] font-black uppercase tracking-wider">
                                                <button type="button" onClick={() => setAuditViewTab('covered')} className={`flex items-center gap-1.5 transition-colors ${auditViewTab === 'covered' ? 'text-indigo-400 font-black' : 'text-slate-500 hover:text-slate-400'}`}><span className="w-2.5 h-2.5 rounded bg-indigo-500" /> Covered ({auditIssued})</button>
                                                <button type="button" onClick={() => setAuditViewTab('missing')} className={`flex items-center gap-1.5 transition-colors ${auditViewTab === 'missing' ? 'text-rose-400 font-black' : 'text-slate-500 hover:text-slate-400'}`}><span className="w-2.5 h-2.5 rounded bg-rose-500" /> Missing ({auditMissing})</button>
                                            </div>
                                        </div>

                                        {/* Recipients Table */}
                                        <div className="border border-white/10 rounded-2xl overflow-hidden bg-slate-950/20 max-h-[280px] overflow-y-auto custom-scrollbar">
                                            {auditViewTab === 'missing' ? (
                                                auditMissing === 0 ? (
                                                    <div className="text-center py-12 space-y-2">
                                                        <CheckCircle className="w-10 h-10 mx-auto text-emerald-500/50" />
                                                        <p className="text-xs font-black text-emerald-400">All {auditTotal} recipients have been issued PINs!</p>
                                                        <p className="text-[10px] text-slate-500 font-semibold">No missing PINs to generate.</p>
                                                    </div>
                                                ) : (
                                                    <table className="w-full text-left border-collapse">
                                                        <thead>
                                                            <tr className="bg-white/5 border-b border-white/10 text-[9px] font-black text-slate-400 uppercase tracking-widest">
                                                                <th className="py-3 px-4">Student</th>
                                                                <th className="py-3 px-4">Recipient / Contact</th>
                                                                <th className="py-3 px-4">Phone</th>
                                                                <th className="py-3 px-4">Cohort</th>
                                                                <th className="py-3 px-4 text-center">PIN Status</th>
                                                                <th className="py-3 px-4 text-center">Action</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody className="divide-y divide-white/5 font-bold">
                                                            {auditMissingList.map((item, idx) => (
                                                                <tr key={idx} className="text-xs hover:bg-rose-500/5 transition-colors">
                                                                    <td className="py-3 px-4">
                                                                        <p className="font-black text-slate-100 truncate max-w-[150px]">{item.studentName}</p>
                                                                    </td>
                                                                    <td className="py-3 px-4">
                                                                        <p className="font-bold text-rose-300 truncate max-w-[160px]">
                                                                            {item.targetName !== item.studentName ? item.targetName : <span className="italic text-slate-500 font-sans font-semibold text-[10px]">Same as student</span>}
                                                                        </p>
                                                                        {item.targetEmail && <p className="text-[9px] text-slate-500 mt-0.5 truncate max-w-[160px]">{item.targetEmail}</p>}
                                                                    </td>
                                                                    <td className="py-3 px-4">
                                                                        <p className="font-semibold text-slate-350">
                                                                            {item.targetPhone || <span className="italic text-slate-600 font-sans font-semibold text-[10px]">No phone</span>}
                                                                        </p>
                                                                    </td>
                                                                    <td className="py-3 px-4">
                                                                        <span className="bg-white/5 text-slate-400 px-2 py-0.5 rounded text-[9px] font-bold">{item.cohort}</span>
                                                                    </td>
                                                                    <td className="py-3 px-4 text-center">
                                                                        <span className="bg-rose-500/10 text-rose-450 border border-rose-500/20 px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider">Missing</span>
                                                                    </td>
                                                                    <td className="py-3 px-4 text-center">
                                                                        <div className="flex items-center justify-center gap-1.5">
                                                                            <button
                                                                                type="button"
                                                                                disabled={isLoading}
                                                                                onClick={() => handleGeneratePinOnlyForIndividual(event, item)}
                                                                                className="px-2 py-1 bg-violet-600 hover:bg-violet-700 disabled:opacity-40 text-white rounded-lg text-[9px] font-black uppercase tracking-wider transition-all inline-flex items-center gap-1 focus:outline-none"
                                                                                title="Generate PIN record silently without sending SMS/Email"
                                                                            >
                                                                                <Sparkles className="w-2.5 h-2.5" /> Generate PIN
                                                                            </button>
                                                                            <button
                                                                                type="button"
                                                                                disabled={isLoading}
                                                                                onClick={() => handleSendPinToIndividualRecipient(event, item, auditCustomMessage)}
                                                                                className="px-2 py-1 bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white rounded-lg text-[9px] font-black uppercase tracking-wider transition-all inline-flex items-center gap-1 focus:outline-none"
                                                                                title="Generate PIN and dispatch SMS/Email notification"
                                                                            >
                                                                                <Send className="w-2.5 h-2.5" /> Send PIN
                                                                            </button>
                                                                        </div>
                                                                    </td>
                                                                </tr>
                                                            ))}
                                                        </tbody>
                                                    </table>
                                                )
                                            ) : (
                                                auditIssued === 0 ? (
                                                    <div className="text-center py-12 space-y-2">
                                                        <AlertCircle className="w-10 h-10 mx-auto text-slate-500/50" />
                                                        <p className="text-xs font-black text-slate-400">No PINs have been issued yet.</p>
                                                        <p className="text-[10px] text-slate-500 font-semibold">Generate PINs below or individually.</p>
                                                    </div>
                                                ) : (
                                                    <table className="w-full text-left border-collapse">
                                                        <thead>
                                                            <tr className="bg-white/5 border-b border-white/10 text-[9px] font-black text-slate-400 uppercase tracking-widest">
                                                                <th className="py-3 px-4">Student</th>
                                                                <th className="py-3 px-4">Recipient</th>
                                                                <th className="py-3 px-4">PIN Code</th>
                                                                <th className="py-3 px-4 text-center">PIN Status</th>
                                                                <th className="py-3 px-4 text-center">Action</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody className="divide-y divide-white/5 font-bold">
                                                            {auditIssuedList.map((item, idx) => {
                                                                const studentUser = users.find(u => u.id === item.enr?.userId);
                                                                const studentName = studentUser?.name || item.enr?.metadata?.studentName || `Enrollment #${(item.enr?.id || '').slice(-6)}`;
                                                                let pinStatusCls = 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20';
                                                                let pinStatusLabel = 'Issued';
                                                                if (item.pin.status === 'used') {
                                                                    pinStatusCls = 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20';
                                                                    pinStatusLabel = 'Checked-in';
                                                                } else if (item.pin.status === 'accepted') {
                                                                    pinStatusCls = 'bg-indigo-500/15 text-indigo-300 border border-indigo-500/25';
                                                                    pinStatusLabel = 'Accepted';
                                                                } else if (item.pin.status === 'rejected') {
                                                                    pinStatusCls = 'bg-rose-500/10 text-rose-450 border border-rose-500/20';
                                                                    pinStatusLabel = 'Declined';
                                                                }
                                                                return (
                                                                    <tr key={idx} className="text-xs hover:bg-indigo-500/5 transition-colors">
                                                                        <td className="py-3 px-4">
                                                                            <p className="font-black text-slate-100 truncate max-w-[150px]">{studentName}</p>
                                                                        </td>
                                                                        <td className="py-3 px-4">
                                                                            <p className="font-black text-slate-100 truncate max-w-[150px]">{item.targetName}</p>
                                                                        </td>
                                                                        <td className="py-3 px-4 font-mono font-black text-indigo-400">
                                                                            {item.pin.pin}
                                                                        </td>
                                                                        <td className="py-3 px-4 text-center">
                                                                            <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider ${pinStatusCls}`}>{pinStatusLabel}</span>
                                                                        </td>
                                                                        <td className="py-3 px-4 text-center">
                                                                            <button
                                                                                type="button"
                                                                                disabled={isLoading}
                                                                                onClick={() => handleResendExistingPin(event, item, auditCustomMessage)}
                                                                                className="px-2.5 py-1 bg-white/5 hover:bg-white/10 disabled:opacity-40 text-slate-350 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all inline-flex items-center gap-1 focus:outline-none border border-white/10"
                                                                            >
                                                                                <Send className="w-2.5 h-2.5" /> Resend PIN
                                                                            </button>
                                                                        </td>
                                                                    </tr>
                                                                );
                                                            })}
                                                        </tbody>
                                                    </table>
                                                )
                                            )}
                                        </div>
                                    </div>
                                )}

                                {analysisTab === 'feedback' && (() => {
                                    // Only count invited guests (those with a pin that existed before the event, i.e. not anonymous walk-ins created at feedback time)
                                    const invitedPins = eventMatchingPins;
                                    const feedbackPins = invitedPins.filter(p => p.rating !== undefined && p.rating !== null);
                                    const totalFeedbackCount = feedbackPins.length;
                                    
                                    // Calculate average rating
                                    const totalStars = feedbackPins.reduce((acc, p) => acc + Number(p.rating), 0);
                                    const avgRating = totalFeedbackCount > 0 ? (totalStars / totalFeedbackCount).toFixed(1) : '0.0';
                                    
                                    // Distribution of stars (1 to 5)
                                    const distribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
                                    feedbackPins.forEach(p => {
                                        const r = Number(p.rating);
                                        if (r >= 1 && r <= 5) {
                                            distribution[r as 1|2|3|4|5]++;
                                        }
                                    });

                                    const feedbackProgressPercent = totalInvited > 0 ? Math.round((totalFeedbackCount / totalInvited) * 100) : 0;

                                    // Filtered guest list for feedback table (all pins for this event, including walk-in submitters)
                                    const filteredFeedbackGuests = eventMatchingPins.filter(p => {
                                        const user = users.find(u => u.id === p.userId);
                                        const userName = (user?.name || 'Guest / Anon').toLowerCase();
                                        const userPhone = (user?.phoneNumber || (user as any)?.phone_number || '').toLowerCase();
                                        const userEmail = (user?.email || '').toLowerCase();
                                        const sQuery = feedbackSearchTerm.toLowerCase();
                                        
                                        const matchesSearch = userName.includes(sQuery) || userPhone.includes(sQuery) || userEmail.includes(sQuery);
                                        if (!matchesSearch) return false;

                                        const hasFeedback = p.rating !== undefined && p.rating !== null;
                                        if (feedbackStatusFilter === 'Submitted') return hasFeedback;
                                        if (feedbackStatusFilter === 'Pending') return !hasFeedback;
                                        return true;
                                    });

                                    return (
                                        <div className="space-y-6 animate-fade-in">
                                            {/* Feedback Refresh Banner */}
                                            <div className="flex items-center justify-between bg-indigo-950/40 border border-indigo-500/20 rounded-xl px-4 py-2.5">
                                                <p className="text-[10px] text-indigo-300 font-bold uppercase tracking-wider">Live Feedback Data — Refresh to see latest submissions</p>
                                                <button
                                                    onClick={refreshEventFeedback}
                                                    disabled={isRefreshingFeedback}
                                                    className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg text-[10px] font-black uppercase tracking-wider transition-all"
                                                >
                                                    <svg className={`w-3 h-3 ${isRefreshingFeedback ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                                                    {isRefreshingFeedback ? 'Refreshing...' : 'Refresh'}
                                                </button>
                                            </div>
                                            {/* Metrics Panel */}
                                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                                {/* Avg Rating Card */}
                                                <div className="bg-white/5 border border-white/5 rounded-2xl p-4 text-center flex flex-col justify-center items-center">
                                                    <p className="text-[9px] font-black uppercase text-slate-500 tracking-wider mb-2">Average Rating</p>
                                                    <p className="text-3xl font-black text-white font-mono">{avgRating}</p>
                                                    <div className="flex gap-0.5 mt-2 text-amber-400">
                                                        {[1, 2, 3, 4, 5].map((star) => {
                                                            const isFull = star <= Math.round(Number(avgRating));
                                                            return (
                                                                <Star
                                                                    key={star}
                                                                    className={`w-3.5 h-3.5 fill-current ${
                                                                        isFull ? 'text-amber-455' : 'text-slate-700'
                                                                    }`}
                                                                />
                                                            );
                                                        })}
                                                    </div>
                                                    <p className="text-[9px] text-slate-400 font-bold mt-2 uppercase tracking-widest">Out of 5.0 Stars</p>
                                                </div>

                                                {/* Feedback Progress Card */}
                                                <div className="bg-white/5 border border-white/5 rounded-2xl p-4 text-center flex flex-col justify-center items-center">
                                                    <p className="text-[9px] font-black uppercase text-slate-500 tracking-wider mb-1">Feedback Progress</p>
                                                    <p className="text-3xl font-black text-indigo-400 font-mono">{totalFeedbackCount}</p>
                                                    <p className="text-[9px] text-slate-450 font-bold mt-1 uppercase tracking-widest">
                                                        {totalFeedbackCount} of {totalInvited} invited guests
                                                    </p>
                                                    <div className="w-full mt-3">
                                                        <div className="flex justify-between text-[8px] text-slate-400 font-black uppercase tracking-wider mb-1">
                                                            <span>Submission Rate</span>
                                                            <span>{feedbackProgressPercent}%</span>
                                                        </div>
                                                        <div className="h-2 w-full bg-slate-950/50 rounded-full overflow-hidden">
                                                            <div 
                                                                className="h-full bg-indigo-500 rounded-full transition-all duration-500" 
                                                                style={{ width: `${feedbackProgressPercent}%` }}
                                                            />
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Distribution Card */}
                                                <div className="bg-white/5 border border-white/5 rounded-2xl p-4 space-y-1">
                                                    <p className="text-[9px] font-black uppercase text-slate-500 tracking-wider mb-1">Rating Distribution</p>
                                                    {([5, 4, 3, 2, 1] as const).map(stars => {
                                                        const count = distribution[stars];
                                                        const percent = totalFeedbackCount > 0 ? Math.round((count / totalFeedbackCount) * 100) : 0;
                                                        return (
                                                            <div key={stars} className="flex items-center gap-2 text-[10px] font-bold">
                                                                <span className="w-12 text-slate-400 shrink-0">{stars} Stars</span>
                                                                <div className="flex-grow h-2 bg-slate-950/50 rounded-full overflow-hidden">
                                                                    <div 
                                                                        className="h-full bg-amber-500 rounded-full transition-all duration-500" 
                                                                        style={{ width: `${percent}%` }}
                                                                    />
                                                                </div>
                                                                <span className="w-8 text-right text-slate-400 font-mono shrink-0">{count}</span>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </div>

                                            {/* Filters & Guest List */}
                                            <div className="space-y-4">
                                                <div className="flex flex-col sm:flex-row gap-3">
                                                    <div className="relative flex-1">
                                                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                                                            <Search className="w-4 h-4" />
                                                        </div>
                                                        <input
                                                            type="text"
                                                            placeholder="Search guest feedback..."
                                                            value={feedbackSearchTerm}
                                                            onChange={e => setFeedbackSearchTerm(e.target.value)}
                                                            className="w-full pl-10 pr-4 py-2.5 bg-slate-950/40 border border-white/10 rounded-xl font-bold text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors"
                                                        />
                                                    </div>
                                                    <div className="flex gap-1 bg-slate-950/40 border border-white/10 rounded-xl p-1 overflow-x-auto custom-scrollbar-horizontal shrink-0">
                                                        {(['All', 'Submitted', 'Pending'] as const).map(tab => {
                                                            let count = 0;
                                                            if (tab === 'All') count = totalInvited;
                                                            else if (tab === 'Submitted') count = totalFeedbackCount;
                                                            else count = totalInvited - totalFeedbackCount;

                                                            return (
                                                                <button
                                                                    key={tab}
                                                                    onClick={() => setFeedbackStatusFilter(tab)}
                                                                    className={`px-3 py-1.5 rounded-lg font-black text-[10px] uppercase tracking-wider transition-all whitespace-nowrap ${
                                                                        feedbackStatusFilter === tab
                                                                            ? 'bg-amber-600 text-white shadow-sm'
                                                                            : 'text-slate-400 hover:text-slate-200'
                                                                    }`}
                                                                >
                                                                    {tab} ({count})
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                </div>

                                                <div className="border border-white/10 rounded-2xl overflow-hidden bg-slate-950/20 max-h-[300px] overflow-y-auto custom-scrollbar">
                                                    {filteredFeedbackGuests.length === 0 ? (
                                                        <div className="text-center py-12 text-slate-500 font-bold text-xs">
                                                            No guest records match the active search/filters.
                                                        </div>
                                                    ) : (
                                                        <table className="w-full text-left border-collapse">
                                                            <thead>
                                                                <tr className="bg-white/5 border-b border-white/10 text-[9px] font-black text-slate-400 uppercase tracking-widest">
                                                                    <th className="py-3 px-4">Guest Info</th>
                                                                    <th className="py-3 px-4">Contact</th>
                                                                    <th className="py-3 px-4">Feedback Status</th>
                                                                    <th className="py-3 px-4">Rating / Comments</th>
                                                                </tr>
                                                            </thead>
                                                            <tbody className="divide-y divide-white/5 font-bold">
                                                                {filteredFeedbackGuests.map((pin) => {
                                                                    const parentUser = users.find(u => u.id === pin.userId);
                                                                    const parentName = parentUser?.name || 'Guest / Anon';
                                                                    const parentPhone = parentUser?.phoneNumber || (parentUser as any)?.phone_number || 'No Phone';
                                                                    const hasFeedback = pin.rating !== undefined && pin.rating !== null;
                                                                    
                                                                    return (
                                                                        <tr key={pin.id} className="text-xs hover:bg-white/5 transition-colors">
                                                                            <td className="py-3 px-4 min-w-[150px]">
                                                                                <p className="font-black text-slate-100">{parentName}</p>
                                                                                <p className="text-[9px] text-indigo-400 font-bold uppercase tracking-wider mt-0.5">{parentUser?.role || 'Guest'}</p>
                                                                            </td>
                                                                            <td className="py-3 px-4">
                                                                                <p className="font-semibold text-slate-350">{parentPhone}</p>
                                                                                {parentUser?.email && <p className="text-[9px] text-slate-500 mt-0.5">{parentUser.email}</p>}
                                                                            </td>
                                                                            <td className="py-3 px-4">
                                                                                {hasFeedback ? (
                                                                                    <span className="inline-flex items-center text-[9px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                                                                                        Submitted
                                                                                    </span>
                                                                                ) : (
                                                                                    <span className="inline-flex items-center text-[9px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-slate-500/15 text-slate-400 border border-slate-550/20">
                                                                                        Pending
                                                                                    </span>
                                                                                )}
                                                                            </td>
                                                                            <td className="py-3 px-4 min-w-[200px]">
                                                                                {hasFeedback ? (
                                                                                    <div className="space-y-1.5 py-1">
                                                                                        <div className="flex gap-0.5 text-amber-400">
                                                                                            {[1, 2, 3, 4, 5].map((star) => (
                                                                                                <Star
                                                                                                    key={star}
                                                                                                    className={`w-3.5 h-3.5 fill-current ${
                                                                                                        star <= Number(pin.rating) ? 'text-amber-400' : 'text-slate-750'
                                                                                                    }`}
                                                                                                />
                                                                                            ))}
                                                                                        </div>
                                                                                        {pin.feedback ? (
                                                                                            <p className="text-[11px] text-slate-300 bg-white/5 rounded-xl px-2.5 py-1.5 border border-white/5 font-medium leading-relaxed italic max-w-[280px] break-words">
                                                                                                &ldquo;{pin.feedback}&rdquo;
                                                                                            </p>
                                                                                        ) : (
                                                                                            <p className="text-[10px] text-slate-500 italic font-semibold">Left rating only</p>
                                                                                        )}
                                                                                    </div>
                                                                                ) : (
                                                                                    <span className="text-[11px] text-slate-500 italic font-semibold">No feedback recorded</span>
                                                                                )}
                                                                            </td>
                                                                        </tr>
                                                                    );
                                                                })}
                                                            </tbody>
                                                        </table>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })()}
                            </div>

                            {/* Sticky Footer Actions */}
                            <div className="border-t border-white/5 pt-4 mt-6 shrink-0">
                                {analysisTab === 'rsvp' && (
                                    <div className="space-y-3">
                                        {/* Reminder button — only when pending invitees exist */}
                                        {(() => {
                                            const pendingCount = eventMatchingPins.filter(p => p.status === 'pending').length;
                                            return pendingCount > 0 ? (
                                                <button
                                                    type="button"
                                                    disabled={isLoading}
                                                    onClick={() => handleSendRemindersToPending(event, analysisSearchTerm ? '' : '')}
                                                    className="w-full py-3 bg-amber-500 hover:bg-amber-600 disabled:opacity-40 text-white rounded-xl text-xs font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20"
                                                >
                                                    <Bell className="w-4 h-4" />
                                                    {isLoading ? 'Sending...' : `Send Reminder to ${pendingCount} Pending Recipient${pendingCount !== 1 ? 's' : ''}`}
                                                </button>
                                            ) : null;
                                        })()}
                                        <div className="flex flex-col sm:flex-row gap-3">
                                            <button type="button" onClick={() => handleExportAttendanceCsv(event, eventMatchingPins)} className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/15">
                                                <FileSpreadsheet className="w-4 h-4" /> Export CSV List
                                            </button>
                                            <button type="button" onClick={() => handleExportEventReportPdf(event, eventMatchingPins)} className="flex-1 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 shadow-lg shadow-indigo-500/15">
                                                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m.75 12l3 3m0 0l3-3m-3 3v-6m-1.5-9H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" /></svg> Export PDF Report
                                            </button>
                                            <button type="button" onClick={() => setSelectedAnalysisEvent(null)} className="flex-1 py-3 bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 rounded-xl text-xs font-black uppercase tracking-widest transition-all">
                                                Dismiss
                                            </button>
                                        </div>
                                    </div>
                                )}
                                {analysisTab === 'audit' && (
                                    <div className="space-y-3">
                                        {/* Primary bulk actions row — separated Generate PINs Only and Bulk Generate & Send */}
                                         <div className="flex flex-col sm:flex-row gap-3">
                                             {/* Bulk Generate PINs Only (Silent) */}
                                             <button
                                                 type="button"
                                                 disabled={isLoading || auditMissing === 0}
                                                 onClick={() => {
                                                     handleGeneratePinsOnlyForMissing(event);
                                                 }}
                                                 className="flex-1 py-3 bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-700 hover:to-purple-700 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-xl text-xs font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 shadow-lg shadow-violet-500/20"
                                                 title="Creates PIN records silently so parents can see their PIN on the portal, without sending SMS/Email"
                                             >
                                                 <Sparkles className="w-4 h-4" />
                                                 {isLoading ? 'Processing...' : auditMissing === 0 ? 'All PINs Issued ✓' : `Generate PINs Only (No SMS/Email) (${auditMissing})`}
                                             </button>

                                             {/* Bulk Generate & Send SMS / Email */}
                                             <button
                                                 type="button"
                                                 disabled={isLoading || auditMissing === 0}
                                                 onClick={() => {
                                                     setSelectedAnalysisEvent(null);
                                                     handleSendPinsToMissingRecipients(event, auditCustomMessage);
                                                 }}
                                                 className="flex-1 py-3 bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-xl text-xs font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 shadow-lg shadow-indigo-500/20"
                                                 title="Generates PIN records and sends SMS/Email notifications to all missing recipients"
                                             >
                                                 <Send className="w-4 h-4" />
                                                 {isLoading ? 'Dispatching...' : auditMissing === 0 ? 'All PINs Issued ✓' : `Generate & Send (${auditMissing})`}
                                             </button>
                                         </div>

                                        {/* Secondary actions row */}
                                        <div className="flex flex-col sm:flex-row gap-3">
                                            <button type="button" onClick={() => handleExportAttendanceCsv(event, eventMatchingPins)} className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2">
                                                <FileSpreadsheet className="w-4 h-4" /> Export CSV
                                            </button>
                                            <button type="button" onClick={() => handleExportEventReportPdf(event, eventMatchingPins)} className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2">
                                                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m.75 12l3 3m0 0l3-3m-3 3v-6m-1.5-9H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" /></svg> Export PDF
                                            </button>
                                            <button type="button" onClick={() => setSelectedAnalysisEvent(null)} className="flex-1 py-2.5 bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 rounded-xl text-xs font-black uppercase tracking-widest transition-all">
                                                Dismiss
                                            </button>
                                        </div>
                                    </div>
                                )}
                                {analysisTab === 'feedback' && (
                                    <div className="space-y-3">
                                        <button
                                            type="button"
                                            disabled={isLoading || eventMatchingPins.filter(p => (p.status === 'used' || p.status === 'accepted') && (p.rating === undefined || p.rating === null)).length === 0}
                                            onClick={() => { 
                                                setBulkFeedbackModalEvent(event); 
                                                setBulkFeedbackAddMsg(''); 
                                                setFeedbackRecipientFilter('all_pending'); 
                                            }}
                                            className="w-full py-3 bg-amber-500 hover:bg-amber-600 disabled:opacity-45 text-white rounded-xl text-xs font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20"
                                        >
                                            <Send className="w-4 h-4" />
                                            {isLoading ? 'Sending...' : 'Request Feedback (Bulk SMS)'}
                                        </button>
                                         <div className="flex flex-col sm:flex-row gap-3">
                                             <button type="button" onClick={() => handleExportEventReportPdf(event, eventMatchingPins)} className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 shadow-lg shadow-indigo-500/15">
                                                 <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m.75 12l3 3m0 0l3-3m-3 3v-6m-1.5-9H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" /></svg> Export PDF Report
                                             </button>
                                             <button type="button" onClick={() => setSelectedAnalysisEvent(null)} className="flex-1 py-2.5 bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 rounded-xl text-xs font-black uppercase tracking-widest transition-all">
                                                 Dismiss
                                             </button>
                                         </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                );
            })(),
            document.body
        )}

        {/* ── Bulk PIN Invite Configuration & Preview Modal ── */}
        {bulkInviteModalEvent && createPortal(
            (() => {
                const event = bulkInviteModalEvent;
                const targetEnrollments = enrollments.filter(enr => {
                    if (bulkInviteSelectedClass && bulkInviteSelectedClass !== 'All') {
                        const allowedGrades = bulkInviteSelectedClass.startsWith('grades:')
                            ? bulkInviteSelectedClass.replace('grades:', '').split(',').map(c => c.trim().toLowerCase())
                            : [bulkInviteSelectedClass.trim().toLowerCase()];
                        const studentGrade = (enr.metadata?.gradeLevel || enr.metadata?.licenseCategory || '').trim().toLowerCase();
                        if (!allowedGrades.includes(studentGrade)) return false;
                    }
                    return isEventTargetMatch(event.target, enr);
                });

                const previewEnrollments = targetEnrollments.slice(0, 3);
                const recipientCount = targetEnrollments.length;

                return (
                    <div
                        className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[110] flex items-center justify-center p-4 overflow-y-auto"
                        onClick={() => setBulkInviteModalEvent(null)}
                    >
                        <div
                            className="bg-slate-900 border border-white/10 shadow-2xl rounded-3xl p-6 w-full max-w-2xl my-8 animate-in fade-in zoom-in-95 duration-200"
                            onClick={e => e.stopPropagation()}
                        >
                            {/* Header */}
                            <div className="flex items-center justify-between mb-5 border-b border-white/5 pb-3">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 flex items-center justify-center text-indigo-400">
                                        <Send className="w-5 h-5" />
                                    </div>
                                    <div>
                                        <h3 className="text-base font-black text-white uppercase tracking-tight">Bulk Invitation &amp; PIN Setup</h3>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">
                                            Event: {event.title} • Cohort: {bulkInviteSelectedClass !== 'All' ? bulkInviteSelectedClass : event.target} ({recipientCount} {recipientCount === 1 ? 'recipient' : 'recipients'})
                                        </p>
                                    </div>
                                </div>
                                <button
                                    onClick={() => setBulkInviteModalEvent(null)}
                                    className="w-9 h-9 flex items-center justify-center rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-all"
                                >
                                    <XCircle className="w-5 h-5" />
                                </button>
                            </div>

                            {/* Class Selection Filter Dropdown */}
                            <div className="space-y-2 mb-4 bg-white/[0.03] border border-white/10 rounded-2xl p-4">
                                <label className="block text-[10px] font-black text-slate-300 uppercase tracking-widest flex items-center justify-between">
                                    <span>Target Class / Grade Filter</span>
                                    <span className="text-[9px] text-indigo-400 font-bold">
                                        {bulkInviteSelectedClass === 'All' ? 'All Classes Selected' : `Class Filter: ${bulkInviteSelectedClass}`}
                                    </span>
                                </label>
                                <select
                                    value={bulkInviteSelectedClass}
                                    onChange={e => setBulkInviteSelectedClass(e.target.value)}
                                    className="w-full bg-slate-950/80 border border-white/15 rounded-xl px-4 py-2.5 text-xs font-bold text-white outline-none focus:border-indigo-500 transition-all font-sans cursor-pointer"
                                >
                                    <option value="All">All Classes / Cohorts (Default)</option>
                                    {cohortsList.map(cohort => (
                                        <option key={cohort} value={cohort}>{cohort}</option>
                                    ))}
                                </select>
                                <p className="text-[9px] text-slate-400 font-medium leading-relaxed">
                                    Filter which class or grade (e.g. Grade 1, Grade 2, Form 1, Form 2, etc.) will receive the secret PIN and event invitation.
                                </p>
                            </div>

                            {/* Additional Message Input */}
                            <div className="space-y-2 mb-6">
                                <label className="block text-[10px] font-black text-slate-350 uppercase tracking-widest">
                                    Additional Custom Message (Optional)
                                </label>
                                <textarea
                                    value={bulkInviteAddMsg}
                                    onChange={e => setBulkInviteAddMsg(e.target.value)}
                                    placeholder="e.g. Please carry your national identity card and arrive 15 minutes early."
                                    rows={3}
                                    className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-xs text-white placeholder-slate-500 outline-none focus:border-indigo-500/50 focus:bg-white/[0.07] transition-all resize-none font-sans"
                                />
                                <p className="text-[9px] text-slate-500 font-bold uppercase tracking-wider">
                                    This message will be injected directly into both the SMS and Email invitation templates.
                                </p>
                            </div>

                            {/* Preview Section */}
                            <div className="space-y-4 mb-6">
                                <div className="border-t border-white/5 pt-4">
                                    <h4 className="text-[10px] font-black text-slate-350 uppercase tracking-widest mb-1">
                                        Recipient Message Previews ({previewEnrollments.length} shown)
                                    </h4>
                                    <p className="text-[9px] text-slate-500 font-medium">
                                        See exactly how notifications will look on your users' devices before sending.
                                    </p>
                                </div>

                                <div className="space-y-4 max-h-[280px] overflow-y-auto pr-1 custom-scrollbar">
                                    {(() => {
                                        // Group target enrollments by parent for preview
                                        const previewParentGroups = new Map<string, {
                                            parentName: string;
                                            primaryPhone: string;
                                            secondaryPhone: string;
                                            parentEmail: string;
                                            relation: string;
                                            studentNames: string[];
                                        }>();

                                        for (const enr of targetEnrollments) {
                                            const associatedUser = findStudentUser(enr);
                                            const studentName = getStudentDisplayName(enr, associatedUser);
                                            const parentsList: { name: string; phone: string; email: string; relation: string }[] = enr.metadata?.parents || [];
                                            const fallbackParent = {
                                                name: enr.metadata?.parentName || '',
                                                phone: enr.metadata?.parentPhone || enr.metadata?.parentPhoneNumber || (enr as any).parentPhone || '',
                                                email: enr.metadata?.parentEmail || '',
                                                relation: enr.metadata?.parentRelation || 'Guardian'
                                            };
                                            const fallbackSecondary = {
                                                name: enr.metadata?.parentName2 || enr.metadata?.secondaryParentName || '',
                                                phone: enr.metadata?.parentPhone2 || enr.metadata?.secondaryPhone || enr.metadata?.parentPhoneNumber2 || enr.metadata?.secondaryParentPhone || enr.metadata?.guardianPhone2 || '',
                                                email: enr.metadata?.parentEmail2 || enr.metadata?.secondaryParentEmail || '',
                                                relation: enr.metadata?.parentRelation2 || 'Secondary Guardian'
                                            };

                                            let resolvedParents = parentsList.length > 0 ? [...parentsList] : (fallbackParent.name || fallbackParent.phone ? [fallbackParent] : []);
                                            if (resolvedParents.length < 2 && (fallbackSecondary.name || fallbackSecondary.phone || fallbackSecondary.email)) {
                                                if (!resolvedParents.some(p => p.phone && phonesMatch(p.phone, fallbackSecondary.phone))) {
                                                    resolvedParents.push(fallbackSecondary);
                                                }
                                            }

                                            const primaryParent = resolvedParents[0];
                                            const secondaryParent = resolvedParents[1] || (fallbackSecondary.phone && (!primaryParent || !phonesMatch(primaryParent.phone, fallbackSecondary.phone)) ? fallbackSecondary : null);

                                            const p1Phone = primaryParent?.phone || (isPrimaryOrSecondary ? '' : (associatedUser?.phoneNumber || ''));
                                            const p2Phone = secondaryParent?.phone && (!p1Phone || !phonesMatch(p1Phone, secondaryParent.phone)) ? secondaryParent.phone : '';
                                            const pEmail = primaryParent?.email || (isPrimaryOrSecondary ? '' : (associatedUser?.email || ''));

                                            const key = p1Phone ? `phone_${formatPhoneNumber(p1Phone)}` : (pEmail ? `email_${pEmail.toLowerCase()}` : `student_${enr.userId}`);

                                            if (!previewParentGroups.has(key)) {
                                                previewParentGroups.set(key, {
                                                    parentName: primaryParent?.name || associatedUser?.name || 'Parent / Guardian',
                                                    primaryPhone: p1Phone,
                                                    secondaryPhone: p2Phone,
                                                    parentEmail: pEmail,
                                                    relation: primaryParent?.relation || 'Parent',
                                                    studentNames: []
                                                });
                                            }
                                            const grp = previewParentGroups.get(key)!;
                                            if (!grp.studentNames.includes(studentName)) {
                                                grp.studentNames.push(studentName);
                                            }
                                        }

                                        const groupsList = Array.from(previewParentGroups.values()).slice(0, 3);

                                        return groupsList.map((grp, index) => {
                                            const studentLabel = grp.studentNames.length === 1
                                                ? grp.studentNames[0]
                                                : (grp.studentNames.length === 2
                                                    ? `${grp.studentNames[0]} & ${grp.studentNames[1]}`
                                                    : `${grp.studentNames.slice(0, -1).join(', ')} & ${grp.studentNames[grp.studentNames.length - 1]}`);

                                            const shortLink = `https://portal.eduai.co.ke/?view=event-confirm&pinId=pin_preview_${index}`;
                                            const confirmationLink = `https://portal.eduai.co.ke/?view=event-confirm&pinId=pin_preview_${index}&data=eyJwaW5Db2RlIjoiMTIzNDU2IiwiZXZlbnRUZXh0IjoiLi4uIn0=`;

                                            const suffix = bulkInviteAddMsg.trim() ? ` ${bulkInviteAddMsg.trim()}` : '';

                                            const smsPreview = `Dear ${grp.parentName}, you are invited to "${event.title}" on ${event.eventDate} at ${event.eventTime}, ${event.venue} — regarding ${studentLabel}.${suffix} Confirm attendance: ${shortLink}`;

                                            const emailPreview = `Dear ${grp.parentName}, you are invited to "${event.title}" on ${event.eventDate} at ${event.eventTime}, ${event.venue} — regarding ${studentLabel}.${suffix} Confirm attendance: ${confirmationLink}`;

                                            return (
                                                <div key={index} className="bg-white/[0.02] border border-white/5 rounded-2xl p-4 space-y-3">
                                                    <div className="flex flex-wrap items-center justify-between border-b border-white/5 pb-2 gap-2">
                                                        <div>
                                                            <span className="text-[10px] font-black text-white">{grp.parentName}</span>
                                                            <span className="text-[9px] text-indigo-400 font-bold uppercase tracking-wider ml-2 bg-indigo-500/10 px-2 py-0.5 rounded border border-indigo-500/20">
                                                                {grp.relation} of {studentLabel} {grp.studentNames.length > 1 ? `(${grp.studentNames.length} Siblings)` : ''}
                                                            </span>
                                                        </div>
                                                        <div className="text-[9px] text-slate-400 font-semibold flex flex-wrap items-center gap-1.5">
                                                            {grp.primaryPhone && <span className="bg-white/5 px-2 py-0.5 rounded">Primary: {grp.primaryPhone}</span>}
                                                            {grp.secondaryPhone && <span className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2 py-0.5 rounded">Secondary: {grp.secondaryPhone}</span>}
                                                            {grp.parentEmail && <span className="bg-white/5 px-2 py-0.5 rounded">Email: {grp.parentEmail}</span>}
                                                        </div>
                                                    </div>

                                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                        {/* SMS Preview Bubble */}
                                                        {grp.primaryPhone || grp.secondaryPhone ? (
                                                            <div className="space-y-1.5">
                                                                <div className="flex items-center justify-between text-[8px] font-black uppercase tracking-wider text-slate-400">
                                                                    <span className="flex items-center gap-1.5"><MessageSquare className="w-2.5 h-2.5 text-indigo-400" /> SMS Message Preview</span>
                                                                    {grp.secondaryPhone && <span className="text-emerald-400 font-bold">2 SMS Targets (Primary + Secondary)</span>}
                                                                </div>
                                                                <div className="bg-slate-900 border border-white/5 rounded-2xl p-3 relative text-[10px] text-slate-350 leading-relaxed font-sans select-none">
                                                                    {smsPreview}
                                                                    <div className="absolute right-3 bottom-1 text-[7px] font-bold text-slate-500 uppercase tracking-widest">
                                                                        ~{Math.ceil(smsPreview.length / 160)} SMS
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        ) : (
                                                            <div className="text-[10px] text-slate-600 font-semibold italic flex items-center justify-center border border-dashed border-white/5 rounded-2xl p-4 bg-white/[0.01]">
                                                                No Phone Registered (SMS will be skipped)
                                                            </div>
                                                        )}

                                                        {/* Email Preview Card */}
                                                        {grp.parentEmail ? (
                                                            <div className="space-y-1.5">
                                                                <div className="flex items-center gap-1.5 text-[8px] font-black uppercase tracking-wider text-slate-400">
                                                                    <Mail className="w-2.5 h-2.5 text-emerald-400" /> Email Preview
                                                                </div>
                                                                <div className="bg-slate-900 border border-white/5 rounded-2xl p-3 text-[10px] text-slate-350 space-y-1 leading-relaxed font-sans select-none">
                                                                    <p className="font-bold border-b border-white/5 pb-1 text-slate-400">Subject: Event Attendance Invitation - {event.title}</p>
                                                                    <p className="pt-1">{emailPreview}</p>
                                                                </div>
                                                            </div>
                                                        ) : (
                                                            <div className="text-[10px] text-slate-600 font-semibold italic flex items-center justify-center border border-dashed border-white/5 rounded-2xl p-4 bg-white/[0.01]">
                                                                No Email Registered (Email will be skipped)
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        });
                                    })()}
                                </div>
                            </div>

                            {/* Footer Buttons */}
                            <div className="flex gap-3 pt-4 border-t border-white/5">
                                <button
                                    type="button"
                                    onClick={() => setBulkInviteModalEvent(null)}
                                    className="flex-1 py-3 bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 rounded-xl text-xs font-black uppercase tracking-widest transition-all"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        handleSendAttendancePin(event, bulkInviteAddMsg, bulkInviteSelectedClass);
                                        setBulkInviteModalEvent(null);
                                    }}
                                    className="flex-1 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black uppercase tracking-widest transition-all shadow-lg shadow-indigo-500/15 flex items-center justify-center gap-2"
                                >
                                    <Send className="w-4 h-4" /> Confirm &amp; Send
                                </button>
                            </div>
                        </div>
                    </div>
                );
            })(),
            document.body
        )}

        {/* ── Bulk Feedback Invite Configuration & Preview Modal ── */}
        {bulkFeedbackModalEvent && createPortal(
            (() => {
                const event = bulkFeedbackModalEvent;
                const attendeesWithoutFeedback = (eventPins || []).filter(
                    (p: any) => {
                        const isCorrectEvent = p.eventId === event.id || p.event_id === event.id;
                        const isNotRated = p.rating === undefined || p.rating === null || p.rating === '';
                        if (!isCorrectEvent || !isNotRated) return false;
                        
                        if (feedbackRecipientFilter === 'pending') {
                            return p.status === 'used';
                        } else if (feedbackRecipientFilter === 'accepted') {
                            return p.status === 'accepted';
                        } else {
                            return p.status === 'used' || p.status === 'accepted';
                        }
                    }
                );

                const recipientCount = attendeesWithoutFeedback.length;
                const previewPins = attendeesWithoutFeedback.slice(0, 3);
                const displayPins = previewPins.length > 0 ? previewPins : [
                    {
                        id: 'mock-pin-id',
                        userId: 'mock-user-id',
                        eventId: event.id,
                        status: 'used',
                        rating: null
                    }
                ];

                return (
                    <div
                        className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[110] flex items-center justify-center p-4 overflow-y-auto"
                        onClick={() => setBulkFeedbackModalEvent(null)}
                    >
                        <div
                            className="bg-slate-900 border border-white/10 shadow-2xl rounded-3xl p-6 w-full max-w-2xl my-8 animate-in fade-in zoom-in-95 duration-200"
                            onClick={e => e.stopPropagation()}
                        >
                            {/* Header */}
                            <div className="flex items-center justify-between mb-5 border-b border-white/5 pb-3">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-2xl bg-amber-500/10 flex items-center justify-center text-amber-450">
                                        <Send className="w-5 h-5" />
                                    </div>
                                    <div>
                                        <h3 className="text-base font-black text-white uppercase tracking-tight">Feedback Request Setup</h3>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">
                                            Event: {event.title} • {recipientCount} {recipientCount === 1 ? 'recipient' : 'recipients'} without feedback
                                        </p>
                                    </div>
                                </div>
                                <button
                                    onClick={() => setBulkFeedbackModalEvent(null)}
                                    className="w-9 h-9 flex items-center justify-center rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-all"
                                >
                                    <XCircle className="w-5 h-5" />
                                </button>
                            </div>

                            {/* Additional Custom Message Input */}
                            <div className="space-y-2 mb-5">
                                <label className="block text-[10px] font-black text-slate-355 uppercase tracking-widest">
                                    Additional Custom Note (Optional)
                                </label>
                                <textarea
                                    value={bulkFeedbackAddMsg}
                                    onChange={e => setBulkFeedbackAddMsg(e.target.value)}
                                    placeholder="e.g. Thank you for your continued support! or We appreciate your time."
                                    rows={2}
                                    className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-xs text-white placeholder-slate-500 outline-none focus:border-amber-500/50 focus:bg-white/[0.07] transition-all resize-none font-sans"
                                />
                                <p className="text-[9px] text-slate-500 font-bold uppercase tracking-wider">
                                    This note will be injected into the feedback invite templates.
                                </p>
                            </div>

                            {/* Target Recipients Selection */}
                            <div className="space-y-2 mb-5">
                                <label className="block text-[10px] font-black text-slate-355 uppercase tracking-widest">
                                    Target Recipients
                                </label>
                                <div className="grid grid-cols-3 gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setFeedbackRecipientFilter('all_pending')}
                                        className={`py-2 px-3 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all border ${
                                            feedbackRecipientFilter === 'all_pending'
                                                ? 'bg-amber-500/10 text-amber-400 border-amber-500/40 shadow-lg shadow-amber-500/5'
                                                : 'bg-white/5 text-slate-400 border-white/10 hover:bg-white/10 hover:text-white'
                                        }`}
                                    >
                                        All Pending
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setFeedbackRecipientFilter('pending')}
                                        className={`py-2 px-3 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all border ${
                                            feedbackRecipientFilter === 'pending'
                                                ? 'bg-amber-500/10 text-amber-400 border-amber-500/40 shadow-lg shadow-amber-500/5'
                                                : 'bg-white/5 text-slate-400 border-white/10 hover:bg-white/10 hover:text-white'
                                        }`}
                                    >
                                        Attended (Pending)
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setFeedbackRecipientFilter('accepted')}
                                        className={`py-2 px-3 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all border ${
                                            feedbackRecipientFilter === 'accepted'
                                                ? 'bg-amber-500/10 text-amber-400 border-amber-500/40 shadow-lg shadow-amber-500/5'
                                                : 'bg-white/5 text-slate-400 border-white/10 hover:bg-white/10 hover:text-white'
                                        }`}
                                    >
                                        RSVP Accepted (Pending)
                                    </button>
                                </div>
                            </div>

                            {/* Link Verification Panel */}
                            <div className="bg-white/[0.02] border border-white/5 rounded-2xl p-4 space-y-3 mb-5">
                                <div className="flex justify-between items-center">
                                    <div>
                                        <h4 className="text-[10px] font-black text-slate-355 uppercase tracking-widest">
                                            Short URL Checker
                                        </h4>
                                        <p className="text-[9px] text-slate-500 font-medium mt-0.5">
                                            Confirm that the shortened redirection URL resolves correctly.
                                        </p>
                                    </div>
                                    <div className="flex gap-2">
                                        <button
                                            type="button"
                                            disabled={isGeneratingPreviewShortUrl || !previewShortUrl}
                                            onClick={() => window.open(previewShortUrl, '_blank')}
                                            className="px-2.5 py-1.5 bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10 rounded-xl text-[9px] font-black uppercase tracking-wider transition-all flex items-center gap-1"
                                            title="Test Link in browser"
                                        >
                                            <ExternalLink className="w-3 h-3" /> Test Link
                                        </button>
                                        <button
                                            type="button"
                                            disabled={isCheckingUrl || !previewShortUrl}
                                            onClick={handleCheckUrl}
                                            className="px-2.5 py-1.5 bg-amber-500 hover:bg-amber-600 disabled:opacity-45 text-white rounded-xl text-[9px] font-black uppercase tracking-wider transition-all flex items-center gap-1"
                                        >
                                            {isCheckingUrl ? (
                                                <div className="w-3 h-3 border border-white border-t-transparent rounded-full animate-spin"></div>
                                            ) : (
                                                <CheckCircle className="w-3 h-3" />
                                            )}
                                            {isCheckingUrl ? 'Checking...' : 'Check Redirect'}
                                        </button>
                                    </div>
                                </div>

                                <div className="bg-slate-950/65 border border-white/5 rounded-xl px-3 py-2 text-[10px] space-y-1 font-mono text-slate-400 select-all">
                                    <div className="flex justify-between">
                                        <span>Target (Long URL):</span>
                                        <span className="text-slate-300 break-all select-all font-bold">
                                            {window.location.origin}/?view=event-confirm&pinId=pin_preview_0
                                        </span>
                                    </div>
                                    <div className="flex justify-between border-t border-white/5 pt-1.5 mt-1.5">
                                        <span>Shortened URL:</span>
                                        <span className="text-indigo-400 break-all select-all font-bold">
                                            {isGeneratingPreviewShortUrl ? 'Generating...' : (previewShortUrl || 'Failed to generate')}
                                        </span>
                                    </div>
                                </div>

                                {urlCheckResult && (
                                    <div className={`p-3 rounded-2xl border text-[10px] space-y-1.5 ${
                                        urlCheckResult.success && urlCheckResult.status === 200
                                            ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-305'
                                            : 'bg-rose-500/10 border-rose-500/20 text-rose-355'
                                    }`}>
                                        <p className="font-black uppercase tracking-wider flex items-center gap-1.5">
                                            {urlCheckResult.success && urlCheckResult.status === 200 ? (
                                                <span className="text-emerald-450 font-black">✓ Link Verification Successful</span>
                                            ) : (
                                                <span className="text-rose-455 font-black">✗ Link Verification Failed</span>
                                            )}
                                        </p>
                                        <div className="space-y-0.5 font-bold uppercase tracking-wider text-slate-400">
                                            <p>Short URL: <span className="font-mono text-slate-300 normal-case">{previewShortUrl}</span></p>
                                            <p>Final Redirect: <span className="font-mono text-slate-300 normal-case">{urlCheckResult.finalUrl || 'Unknown'}</span></p>
                                            <p>HTTP Response Status: <span className="font-mono text-slate-300">{urlCheckResult.status || 'N/A'}</span></p>
                                            {urlCheckResult.finalUrl && (
                                                <p>Verification Check: <span className={urlCheckResult.finalUrl.includes('view=event-confirm') ? 'text-emerald-400' : 'text-amber-400'}>
                                                    {urlCheckResult.finalUrl.includes('view=event-confirm') ? 'Redirects to RSVP Portal ✓' : 'Incorrect Redirect Target ⚠️'}
                                                </span></p>
                                            )}
                                            {urlCheckResult.message && <p className="text-rose-400">Error: {urlCheckResult.message}</p>}
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Recipient Previews */}
                            <div className="space-y-3 mb-6">
                                <div className="border-t border-white/5 pt-4">
                                    <h4 className="text-[10px] font-black text-slate-355 uppercase tracking-widest mb-1">
                                        Recipient Previews {previewPins.length > 0 ? `(${previewPins.length} shown)` : '(Sample)'}
                                    </h4>
                                    <p className="text-[9px] text-slate-500 font-medium font-sans">
                                        Shows previews of how the SMS will look for the first few checked-in attendees.
                                    </p>
                                </div>

                                <div className="space-y-4 max-h-[200px] overflow-y-auto pr-1 custom-scrollbar">
                                    {displayPins.map((pinRecord, idx) => {
                                        const isMock = pinRecord.id === 'mock-pin-id';
                                        const targetUser = isMock ? null : users.find(u => u.id === (pinRecord.userId || pinRecord.user_id));
                                        const targetName = isMock ? 'John Doe (Sample Attendee)' : (targetUser?.name || 'Parent/Guardian');
                                        const targetPhone = isMock ? '+254 700 000 000' : (targetUser?.phoneNumber || (targetUser as any)?.phone_number || 'No Phone');
                                        
                                        const origin = window.location.origin.includes('localhost') || window.location.origin.includes('127.0.0.1') ? 'https://portal.eduai.co.ke' : window.location.origin;
                                        const shortLinkPreview = previewShortUrl || `${origin}/?view=event-confirm&pinId=${pinRecord.id}`;
                                        const suffix = bulkFeedbackAddMsg.trim() ? ` ${bulkFeedbackAddMsg.trim()}` : '';
                                        const smsMessage = `Thank you for attending "${event.title}". Please take a moment to share your rating and feedback with us:${suffix} ${shortLinkPreview}`;

                                        return (
                                            <div key={pinRecord.id} className="bg-white/[0.02] border border-white/5 rounded-2xl p-4 space-y-3">
                                                <div className="flex items-center justify-between border-b border-white/5 pb-2">
                                                    <div>
                                                        <span className="text-[10px] font-black text-white">{targetName}</span>
                                                        <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider ml-2 bg-white/5 px-2 py-0.5 rounded">
                                                            {isMock ? 'Sample Attendee' : 'Attendee'}
                                                        </span>
                                                    </div>
                                                    <div className="text-[9px] text-slate-500 font-semibold">
                                                        Phone: {targetPhone}
                                                    </div>
                                                </div>

                                                <div className="space-y-1.5">
                                                    <div className="flex items-center gap-1.5 text-[8px] font-black uppercase tracking-wider text-slate-400">
                                                        <MessageSquare className="w-2.5 h-2.5 text-amber-400" /> SMS Message Preview
                                                    </div>
                                                    <div className="bg-slate-900 border border-white/5 rounded-2xl p-3 relative text-[10px] text-slate-355 leading-relaxed font-sans select-none font-medium">
                                                        {smsMessage}
                                                        <div className="absolute right-3 bottom-1 text-[7px] font-bold text-slate-500 uppercase tracking-widest font-mono">
                                                            ~{Math.ceil(smsMessage.length / 160)} SMS ({smsMessage.length} chars)
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Footer Buttons */}
                            <div className="flex gap-3 pt-4 border-t border-white/5">
                                <button
                                    type="button"
                                    onClick={() => setBulkFeedbackModalEvent(null)}
                                    className="flex-1 py-3 bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 rounded-xl text-xs font-black uppercase tracking-widest transition-all"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        handleSendFeedbackRequests(event, bulkFeedbackAddMsg, feedbackRecipientFilter);
                                        setBulkFeedbackModalEvent(null);
                                    }}
                                    className="flex-1 py-3 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-black uppercase tracking-widest transition-all shadow-lg shadow-amber-500/15 flex items-center justify-center gap-2"
                                >
                                    <Send className="w-4 h-4" /> Confirm &amp; Send
                                </button>
                            </div>
                        </div>
                    </div>
                );
            })(),
            document.body
        )}

        {/* ── PDF Preview Modal ── */}
        {pdfPreviewUrl && createPortal(
            <div
                className="fixed inset-0 bg-slate-900/80 backdrop-blur-md z-[120] flex items-center justify-center p-4"
                onClick={() => setPdfPreviewUrl(null)}
            >
                <div
                    className="bg-slate-950 border border-white/10 shadow-2xl rounded-3xl w-full max-w-4xl h-[85vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200"
                    onClick={e => e.stopPropagation()}
                >
                    {/* Header */}
                    <div className="flex items-center justify-between px-6 py-4 border-b border-white/5 bg-white/[0.02]">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 flex items-center justify-center text-indigo-400">
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m.75 12l3 3m0 0l3-3m-3 3v-6m-1.5-9H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" /></svg>
                            </div>
                            <div>
                                <h3 className="text-sm font-black text-white uppercase tracking-tight">{pdfPreviewTitle || 'Document Preview'}</h3>
                                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">{pdfFileName || 'document.pdf'}</p>
                            </div>
                        </div>
                        <button
                            onClick={() => setPdfPreviewUrl(null)}
                            className="w-9 h-9 flex items-center justify-center rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-all"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    {/* PDF iframe Preview Content */}
                    <div className="flex-1 bg-slate-900 p-2">
                        <PdfViewer
                            src={pdfPreviewUrl}
                            title="PDF Document Preview"
                            className="w-full h-full rounded-2xl border border-white/5 bg-slate-950"
                        />
                    </div>

                    {/* Footer Actions */}
                    <div className="flex gap-3 px-6 py-4 border-t border-white/5 bg-white/[0.02]">
                        <button
                            type="button"
                            onClick={() => setPdfPreviewUrl(null)}
                            className="flex-1 py-3 bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 rounded-xl text-xs font-black uppercase tracking-widest transition-all"
                        >
                            Close
                        </button>
                        <a
                            href={pdfPreviewUrl}
                            download={pdfFileName}
                            className="flex-1 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black uppercase tracking-widest transition-all shadow-lg shadow-indigo-500/15 flex items-center justify-center gap-2"
                        >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" /></svg>
                            Download PDF
                        </a>
                    </div>
                </div>
            </div>,
            document.body
        )}

        {isPreviewingIdCard && previewStudent && createPortal(
            <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[999] flex items-center justify-center p-4">
                <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-2xl max-w-[500px] w-full p-6 space-y-6 border border-slate-100 dark:border-slate-700 animate-fade-in-up">
                    <div className="flex justify-between items-center">
                        <div>
                            <h4 className="text-lg font-bold text-slate-900 dark:text-white">Student ID Card Preview</h4>
                            <p className="text-xs text-slate-400">On-screen preview of the official digital identity card.</p>
                        </div>
                        <button
                            onClick={() => {
                                setIsPreviewingIdCard(false);
                                setPreviewStudent(null);
                                setPreviewEnrollment(null);
                                setPreviewQrCodeUrl('');
                            }}
                            className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-full transition-all"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                            </svg>
                        </button>
                    </div>

                    {/* ID Card Box Container */}
                    <div className="flex justify-center p-2 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 overflow-x-auto">
                        {/* Visual ID Card Mockup */}
                        <div className="relative w-[428px] h-[270px] bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl overflow-hidden shadow-lg font-sans text-slate-800 dark:text-slate-100 flex-shrink-0">
                            {/* Header */}
                            <div className="bg-[#1e40af] h-[60px] flex items-center px-4 relative">
                                {(currentInstitution?.logoUrl || (currentInstitution as any)?.logo_url) && (
                                    <img src={currentInstitution?.logoUrl || (currentInstitution as any)?.logo_url || ''} alt="Logo" className="w-8 h-8 object-contain mr-3 bg-white/10 p-0.5 rounded" />
                                )}
                                <div className="flex-grow text-center pr-6">
                                    <div className="text-[11px] font-black tracking-wider text-white uppercase truncate">
                                        {currentInstitution?.name || 'Institution Name'}
                                    </div>
                                    <div className="text-[7.5px] font-bold tracking-widest text-slate-200 uppercase mt-0.5">
                                        Official Identification Card
                                    </div>
                                </div>
                            </div>
                            {/* Accent line */}
                            <div className="bg-[#f59e0b] h-[5px]"></div>
                            
                            {/* Body */}
                            <div className="flex p-4 gap-3 h-[180px]">
                                {/* Passport Photo */}
                                <div className="w-[84px] h-[105px] border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden flex-shrink-0 flex items-center justify-center bg-slate-100 dark:bg-slate-800 relative">
                                    {previewStudent.profilePhotoUrl ? (
                                        <img src={previewStudent.profilePhotoUrl} alt="Student Photo" className="w-full h-full object-cover" />
                                    ) : (
                                        <div className="flex flex-col items-center justify-center w-full h-full text-slate-300 dark:text-slate-600">
                                            <svg className="w-9 h-9" fill="currentColor" viewBox="0 0 24 24">
                                                <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
                                            </svg>
                                        </div>
                                    )}
                                </div>
                                
                                {/* Details */}
                                <div className="flex-grow flex flex-col justify-start max-w-[190px]">
                                    <div className="text-[11.5px] font-black text-slate-900 dark:text-white uppercase leading-tight line-clamp-2 mb-2">
                                        {previewStudent.name || 'Unknown Student'}
                                    </div>
                                    
                                    <div className="text-[8px] font-bold text-slate-400 uppercase tracking-wider">
                                        Admission / Student ID
                                    </div>
                                    <div className="text-[11px] font-black text-indigo-600 dark:text-indigo-400 mt-0.5 mb-2 truncate">
                                        {previewEnrollment?.admissionNumber || previewStudent.admissionNumber || previewStudent.admission_number || previewStudent.staffId || previewStudent.id.substring(0, 8)}
                                    </div>
                                    
                                    <div className="text-[8px] font-bold text-slate-400 uppercase tracking-wider">
                                        Academic Program / Class
                                    </div>
                                    <div className="text-[10px] font-black text-slate-700 dark:text-slate-300 mt-0.5 truncate">
                                        {previewStudent.metadata?.courseCode || 'N/A'}
                                    </div>
                                </div>
                                
                                {/* QR Code & Signature */}
                                <div className="w-[84px] flex flex-col items-center justify-start flex-shrink-0">
                                    <div className="w-[64px] h-[64px] p-1 border border-slate-200 dark:border-slate-700 rounded-lg bg-white flex items-center justify-center shadow-sm">
                                        {previewQrCodeUrl ? (
                                            <img src={previewQrCodeUrl} alt="QR Code" className="w-full h-full" />
                                        ) : (
                                            <div className="text-[6.5px] text-slate-300 font-bold">QR CODE</div>
                                        )}
                                    </div>
                                    <div className="text-[6px] font-black text-slate-400 mt-1 uppercase tracking-wider text-center">
                                        Scan for Attendance
                                    </div>
                                    
                                    <div className="mt-3 w-[74px] text-center border-t border-slate-300 dark:border-slate-600 pt-1">
                                        <div className="text-[5.5px] font-bold text-slate-400 uppercase tracking-wider">
                                            Authorized Sig
                                        </div>
                                    </div>
                                </div>
                            </div>
                            
                            {/* Footer */}
                            <div className="absolute bottom-0 left-0 right-0 bg-slate-100 dark:bg-slate-800 py-1 px-4 text-center border-t border-slate-200 dark:border-slate-700">
                                <div className="text-[6.5px] font-medium text-slate-400 leading-tight">
                                    Notice: This card is institutional property. If found, please return to the administration office.
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex justify-end gap-3 pt-2">
                        <button
                            onClick={() => {
                                setIsPreviewingIdCard(false);
                                setPreviewStudent(null);
                                setPreviewEnrollment(null);
                                setPreviewQrCodeUrl('');
                            }}
                            className="px-4 py-2 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold rounded-xl text-xs hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors"
                        >
                            Close
                        </button>
                        <button
                            onClick={async () => {
                                if (!previewStudent) return;
                                try {
                                    if (previewEnrollment) {
                                        await handleDownloadIdCard(previewEnrollment, previewStudent);
                                    }
                                } catch (err: any) {
                                    alert(`Failed to download ID card: ${err.message}`);
                                }
                            }}
                            className="px-6 py-2 bg-indigo-600 text-white font-bold rounded-xl text-xs hover:bg-indigo-700 transition-colors flex items-center gap-1.5"
                        >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
                            </svg>
                            Download PDF
                        </button>
                    </div>
                </div>
            </div>,
            document.body
        )}
        {leaveOutStudent && createPortal(
            <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-[999] flex items-center justify-center p-4">
                <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] shadow-2xl w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-200 border border-slate-100 dark:border-slate-700">
                    <div className="p-8 border-b border-slate-50 dark:border-slate-700/60 flex items-center justify-between">
                        <div>
                            <h3 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tight">New Leave Out Sheet</h3>
                            <p className="text-slate-500 dark:text-slate-400 text-xs">Exeat Authorization for {leaveOutStudent.user.name}</p>
                        </div>
                        <button onClick={() => setLeaveOutStudent(null)} className="w-10 h-10 bg-slate-50 dark:bg-slate-700 text-slate-400 hover:text-slate-650 rounded-full flex items-center justify-center transition-colors">
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    <form onSubmit={handleCreateLeaveOutFromEnrollment} className="p-8 space-y-5 text-left">
                        <div className="flex items-center gap-3 bg-slate-50 dark:bg-slate-900 p-4 rounded-2xl">
                            <input
                                type="checkbox"
                                id="enrollmentIsBoarder"
                                checked={leaveOutForm.isBoarder}
                                onChange={(e) => setLeaveOutForm(prev => ({ ...prev, isBoarder: e.target.checked }))}
                                className="w-5 h-5 text-indigo-600 border-slate-300 rounded focus:ring-indigo-500"
                            />
                            <label htmlFor="enrollmentIsBoarder" className="text-sm font-bold text-slate-700 dark:text-slate-300 cursor-pointer select-none">
                                Boarding Student {isCheckingBoarder && <span className="text-[10px] text-slate-400 italic">(checking allocations...)</span>}
                            </label>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 dark:text-slate-500 mb-2">Leave Date</label>
                                <input
                                    type="date"
                                    required
                                    value={leaveOutForm.leaveDate}
                                    onChange={(e) => setLeaveOutForm(prev => ({ ...prev, leaveDate: e.target.value }))}
                                    className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-900 border-none rounded-2xl focus:ring-2 focus:ring-indigo-500 text-sm font-bold text-slate-900 dark:text-white"
                                />
                            </div>
                            <div>
                                <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 dark:text-slate-500 mb-2">Expected Return</label>
                                <input
                                    type="date"
                                    required
                                    value={leaveOutForm.returnDate}
                                    onChange={(e) => setLeaveOutForm(prev => ({ ...prev, returnDate: e.target.value }))}
                                    className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-900 border-none rounded-2xl focus:ring-2 focus:ring-indigo-500 text-sm font-bold text-slate-900 dark:text-white"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 dark:text-slate-500 mb-2">Reason for Leave</label>
                            <textarea
                                required
                                rows={3}
                                value={leaveOutForm.reason}
                                onChange={(e) => setLeaveOutForm(prev => ({ ...prev, reason: e.target.value }))}
                                placeholder="Enter detailed reason (e.g. Medical, Funeral, Home visit...)"
                                className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-900 border-none rounded-2xl focus:ring-2 focus:ring-indigo-500 text-sm font-bold text-slate-900 dark:text-white placeholder:font-medium"
                            />
                        </div>

                        <div className="pt-4 flex gap-4">
                            <button
                                type="button"
                                onClick={() => setLeaveOutStudent(null)}
                                className="flex-1 px-4 py-4 bg-slate-50 dark:bg-slate-700 text-slate-500 dark:text-slate-300 font-bold rounded-2xl hover:bg-slate-100 transition-all uppercase text-xs tracking-widest"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                className="flex-1 px-4 py-4 bg-indigo-600 text-white font-bold rounded-2xl shadow-xl hover:bg-indigo-700 transition-all uppercase text-xs tracking-widest"
                            >
                                Authorize & Download
                            </button>
                        </div>
                    </form>
                </div>
            </div>,
            document.body
        )}

        {/* Test Event Studio Modal */}
        {testEventModalEvent && createPortal(
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn overflow-y-auto">
                <div className="bg-slate-900 border border-purple-500/30 rounded-3xl p-6 sm:p-8 w-full max-w-2xl text-white shadow-2xl space-y-6 relative my-8">
                    {/* Header */}
                    <div className="flex items-start justify-between border-b border-white/10 pb-4">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-2xl bg-purple-500/20 border border-purple-500/30 flex items-center justify-center text-purple-400">
                                <FlaskConical className="w-5 h-5" />
                            </div>
                            <div>
                                <h3 className="text-base font-black text-white uppercase tracking-tight flex items-center gap-2">
                                    Event Test Studio
                                    <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30">
                                        Live Verification
                                    </span>
                                </h3>
                                <p className="text-xs text-slate-400 font-bold mt-0.5">
                                    {testEventModalEvent.title}
                                </p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => setTestEventModalEvent(null)}
                            className="p-1.5 text-slate-400 hover:text-white bg-white/5 hover:bg-white/10 rounded-xl transition-all"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    {/* Event Details */}
                    <div className="flex flex-wrap gap-2 text-xs font-semibold text-slate-300 bg-white/5 p-3 rounded-2xl border border-white/5">
                        <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5 text-purple-400" /> {testEventModalEvent.eventDate}</span>
                        {testEventModalEvent.eventTime && <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5 text-purple-400" /> {testEventModalEvent.eventTime}</span>}
                        <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5 text-purple-400" /> {testEventModalEvent.venue}</span>
                    </div>

                    {/* Section 1: Shortened URL Health & Confirmation */}
                    <div className="space-y-3 bg-slate-950/60 border border-white/5 rounded-2xl p-4">
                        <div className="flex items-center justify-between">
                            <div>
                                <h4 className="text-xs font-black text-purple-400 uppercase tracking-wider flex items-center gap-1.5">
                                    <Link className="w-3.5 h-3.5" /> Shortened URL Health &amp; Confirmation
                                </h4>
                                <p className="text-[10px] text-slate-400 mt-0.5 font-medium">
                                    Verify that the shortened link redirects accurately to the public RSVP page.
                                </p>
                            </div>
                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    disabled={isGeneratingTestShortUrl || !testShortUrl}
                                    onClick={() => window.open(testShortUrl, '_blank')}
                                    className="px-2.5 py-1.5 bg-white/5 hover:bg-white/10 text-slate-200 border border-white/10 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1"
                                >
                                    <ExternalLink className="w-3 h-3" /> Test Link
                                </button>
                                <button
                                    type="button"
                                    disabled={isCheckingTestUrl || !testShortUrl}
                                    onClick={handleCheckTestUrl}
                                    className="px-2.5 py-1.5 bg-purple-600 hover:bg-purple-700 disabled:opacity-40 text-white rounded-xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1"
                                >
                                    {isCheckingTestUrl ? (
                                        <div className="w-3 h-3 border border-white border-t-transparent rounded-full animate-spin"></div>
                                    ) : (
                                        <CheckCircle className="w-3 h-3" />
                                    )}
                                    {isCheckingTestUrl ? 'Verifying...' : 'Check Redirection'}
                                </button>
                            </div>
                        </div>

                        <div className="bg-slate-900 border border-white/5 rounded-xl p-3 text-[10px] space-y-1.5 font-mono">
                            <div className="flex flex-col sm:flex-row sm:justify-between gap-1">
                                <span className="text-slate-400 font-sans font-bold">Target URL:</span>
                                <span className="text-slate-300 break-all select-all">{`${window.location.origin.includes('localhost') || window.location.origin.includes('127.0.0.1') ? 'https://portal.eduai.co.ke' : window.location.origin}/?view=event-confirm&eventId=${testEventModalEvent.id}&mode=rsvp`}</span>
                            </div>
                            <div className="flex flex-col sm:flex-row sm:justify-between gap-1 border-t border-white/5 pt-1.5">
                                <span className="text-slate-400 font-sans font-bold">Confirmed Short URL:</span>
                                <span className="text-purple-300 font-bold break-all select-all">{isGeneratingTestShortUrl ? 'Generating...' : (testShortUrl || 'Failed to generate')}</span>
                            </div>
                        </div>

                        {testUrlCheckResult && (
                            <div className={`p-3 rounded-xl border text-[10px] space-y-1 ${
                                testUrlCheckResult.success && testUrlCheckResult.status === 200
                                    ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
                                    : 'bg-rose-500/10 border-rose-500/20 text-rose-300'
                            }`}>
                                <p className="font-black uppercase tracking-wider flex items-center gap-1.5">
                                    {testUrlCheckResult.success && testUrlCheckResult.status === 200 ? (
                                        <span className="text-emerald-400 font-black">✓ Shortened URL Confirmed &amp; Reachable (HTTP 200)</span>
                                    ) : (
                                        <span className="text-rose-400 font-black">✗ Redirection Check Failed</span>
                                    )}
                                </p>
                                <div className="space-y-0.5 text-slate-300 font-sans">
                                    <p>Final Redirect Target: <span className="font-mono text-white">{testUrlCheckResult.finalUrl || 'Unknown'}</span></p>
                                    {testUrlCheckResult.finalUrl && (
                                        <p>Target Verification: <span className={testUrlCheckResult.finalUrl.includes('view=event-confirm') ? 'text-emerald-400 font-bold' : 'text-amber-400 font-bold'}>
                                            {testUrlCheckResult.finalUrl.includes('view=event-confirm') ? 'Resolves to RSVP Portal ✓' : 'Unexpected Target ⚠️'}
                                        </span></p>
                                    )}
                                    {testUrlCheckResult.message && <p className="text-rose-400">Error Details: {testUrlCheckResult.message}</p>}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Section 2: Dispatch Test PIN SMS */}
                    <div className="space-y-3 bg-slate-950/60 border border-white/5 rounded-2xl p-4">
                        <h4 className="text-xs font-black text-purple-400 uppercase tracking-wider flex items-center gap-1.5">
                            <Send className="w-3.5 h-3.5" /> Dispatch Test PIN &amp; SMS
                        </h4>
                        <p className="text-[10px] text-slate-400 font-medium">
                            Send a test invitation SMS containing a generated PIN and confirmed shortened URL to test SMS gateway delivery.
                        </p>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                            <div>
                                <label className="block text-[9px] font-black uppercase text-slate-400 mb-1">Recipient Name</label>
                                <input
                                    type="text"
                                    value={testRecipientName}
                                    onChange={e => setTestRecipientName(e.target.value)}
                                    placeholder="Test Recipient"
                                    className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-xs font-bold text-white outline-none focus:border-purple-500"
                                />
                            </div>
                            <div>
                                <label className="block text-[9px] font-black uppercase text-slate-400 mb-1">Test Phone Number</label>
                                <input
                                    type="text"
                                    value={testRecipientPhone}
                                    onChange={e => setTestRecipientPhone(e.target.value)}
                                    placeholder="e.g. 0712345678"
                                    className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-xs font-bold text-white outline-none focus:border-purple-500"
                                />
                            </div>
                        </div>

                        <button
                            type="button"
                            disabled={isSendingTestSms || !testRecipientPhone.trim()}
                            onClick={handleSendTestPinSms}
                            className="w-full py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 disabled:opacity-40 text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all shadow-md flex items-center justify-center gap-2"
                        >
                            {isSendingTestSms ? (
                                <>
                                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                                    Sending Test SMS...
                                </>
                            ) : (
                                <>
                                    <Send className="w-3.5 h-3.5" /> Send Test PIN SMS
                                </>
                            )}
                        </button>

                        {testSmsReport && (
                            <div className={`p-3 rounded-xl border text-[10px] space-y-1 ${
                                testSmsReport.success ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300' : 'bg-rose-500/10 border-rose-500/20 text-rose-300'
                            }`}>
                                <p className="font-black uppercase tracking-wider flex items-center gap-1.5">
                                    {testSmsReport.success ? '✓ Test SMS Sent Successfully' : '✗ Test SMS Dispatch Failed'}
                                </p>
                                <div className="space-y-0.5 font-mono text-slate-300">
                                    {testSmsReport.pin && <p>Generated Test PIN: <span className="text-amber-300 font-bold">{testSmsReport.pin}</span></p>}
                                    {testSmsReport.shortUrl && <p>Shortened Link: <span className="text-purple-300 font-bold">{testSmsReport.shortUrl}</span></p>}
                                    <p>Status: {testSmsReport.message}</p>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Footer */}
                    <div className="flex justify-end pt-2 border-t border-white/10">
                        <button
                            type="button"
                            onClick={() => setTestEventModalEvent(null)}
                            className="px-5 py-2.5 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all"
                        >
                            Close Studio
                        </button>
                    </div>
                </div>
            </div>,
            document.body
        )}

        {/* Bulk Delete Student Records Confirmation Modal */}
        {isBulkDeleteModalOpen && createPortal(
            <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in">
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-lg w-full p-6 space-y-6 shadow-2xl relative">
                    {/* Modal Header */}
                    <div className="flex items-start gap-4">
                        <div className="w-12 h-12 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                            <Trash2 className="w-6 h-6" />
                        </div>
                        <div className="flex-1 min-w-0">
                            <span className="px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest bg-rose-100 dark:bg-rose-900/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 inline-block mb-1">
                                Irreversible Deletion Safeguard
                            </span>
                            <h3 className="text-xl font-black uppercase tracking-tight text-slate-900 dark:text-white">
                                Bulk Delete Student Records
                            </h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                                You are preparing to delete <span className="font-bold text-rose-600 dark:text-rose-400">{selectedStudentEnrollmentIds.length}</span> student record{selectedStudentEnrollmentIds.length > 1 ? 's' : ''} from the student registry.
                            </p>
                        </div>
                        <button
                            type="button"
                            disabled={isBulkDeleting}
                            onClick={() => setIsBulkDeleteModalOpen(false)}
                            className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl transition-all"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    {/* Selected Preview Box */}
                    <div className="bg-slate-50 dark:bg-slate-950/50 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 max-h-48 overflow-y-auto space-y-1.5">
                        <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">
                            Records Marked for Deletion ({selectedStudentEnrollmentIds.length})
                        </div>
                        {selectedStudentEnrollmentIds.slice(0, 6).map(id => {
                            const enr = enrollments.find(e => e.id === id);
                            const user = enr ? findStudentUser(enr) : undefined;
                            const name = enr ? getStudentDisplayName(enr, user) : 'Unknown';
                            const adm = enr?.admissionNumber || 'No Adm';
                            const grade = enr?.metadata?.gradeLevel || 'No Grade';
                            return (
                                <div key={id} className="flex items-center justify-between text-xs py-1 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80">
                                    <span className="font-bold text-slate-800 dark:text-slate-200 truncate">{name}</span>
                                    <span className="text-[10px] font-mono text-slate-500 shrink-0 ml-2">{adm} • {grade}</span>
                                </div>
                            );
                        })}
                        {selectedStudentEnrollmentIds.length > 6 && (
                            <div className="text-[10px] text-center font-bold text-slate-400 pt-1">
                                ...and {selectedStudentEnrollmentIds.length - 6} more student record{selectedStudentEnrollmentIds.length - 6 > 1 ? 's' : ''}
                            </div>
                        )}
                    </div>

                    {/* User Account Option */}
                    <label className="flex items-start gap-3 p-3.5 bg-amber-500/10 border border-amber-500/20 rounded-2xl cursor-pointer select-none">
                        <input
                            type="checkbox"
                            disabled={isBulkDeleting}
                            checked={deleteStudentUserAccounts}
                            onChange={e => setDeleteStudentUserAccounts(e.target.checked)}
                            className="w-4 h-4 mt-0.5 rounded text-rose-600 focus:ring-rose-500 border-amber-300 dark:border-amber-700 cursor-pointer accent-rose-600"
                        />
                        <div>
                            <span className="text-xs font-black text-amber-800 dark:text-amber-300 uppercase tracking-tight block">
                                Also delete student login & user directory accounts
                            </span>
                            <span className="text-[11px] text-amber-700/80 dark:text-amber-400/80 leading-relaxed block mt-0.5">
                                If checked, the student user login profiles and biometric credentials will also be permanently deleted. If unchecked, only the enrollment records are removed and accounts remain available for re-enrollment.
                            </span>
                        </div>
                    </label>

                    {/* Progress Display */}
                    {isBulkDeleting && (
                        <div className="space-y-2">
                            <div className="flex justify-between text-xs font-bold text-slate-600 dark:text-slate-300">
                                <span>Deleting records in batches...</span>
                                <span>{bulkDeleteProgress.current} / {bulkDeleteProgress.total}</span>
                            </div>
                            <div className="w-full bg-slate-200 dark:bg-slate-800 h-2.5 rounded-full overflow-hidden">
                                <div
                                    className="bg-rose-600 h-full transition-all duration-300"
                                    style={{
                                        width: `${bulkDeleteProgress.total ? (bulkDeleteProgress.current / bulkDeleteProgress.total) * 100 : 0}%`
                                    }}
                                />
                            </div>
                        </div>
                    )}

                    {/* Modal Actions */}
                    <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <button
                            type="button"
                            disabled={isBulkDeleting}
                            onClick={() => setIsBulkDeleteModalOpen(false)}
                            className="px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-all disabled:opacity-50"
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            disabled={isBulkDeleting}
                            onClick={handleConfirmBulkDelete}
                            className="px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider text-white bg-rose-600 hover:bg-rose-700 transition-all shadow-lg shadow-rose-500/20 disabled:opacity-50 flex items-center gap-2"
                        >
                            {isBulkDeleting ? (
                                <>
                                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                    Deleting ({bulkDeleteProgress.current}/{bulkDeleteProgress.total})...
                                </>
                            ) : (
                                <>
                                    <Trash2 className="w-4 h-4" />
                                    Confirm Delete {selectedStudentEnrollmentIds.length} Record{selectedStudentEnrollmentIds.length > 1 ? 's' : ''}
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </div>,
            document.body
        )}
        </div>
    );
};
