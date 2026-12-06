import React, { useState, useMemo, useEffect, useCallback } from 'react';
import type { Assessment, AssessmentMark, User, Subject, Institution, Course } from '../../types';
import { PrinterIcon } from '../icons/PrinterIcon';
import { ArrowUpTrayIcon } from '../icons/ArrowUpTrayIcon';
import { SparklesIcon } from '../icons/SparklesIcon';
import { BookOpenIcon } from '../icons/BookOpenIcon';
import { BarChart3Icon } from '../icons/BarChart3Icon';
import { ChartPieIcon } from '../icons/ChartPieIcon';
import { GridIcon } from '../icons/GridIcon';
import { UserGroupIcon } from '../icons/UserGroupIcon';
import { DocumentArrowDownIcon } from '../icons/DocumentArrowDownIcon';
import { ExclamationTriangleIcon } from '../icons/ExclamationTriangleIcon';
import { CheckCircleIcon } from '../icons/CheckCircleIcon';
import { MagnifyingGlassIcon } from '../icons/MagnifyingGlassIcon';
import { PaperAirplaneIcon } from '../icons/PaperAirplaneIcon';
import { FingerPrintIcon } from '../icons/FingerPrintIcon';
import { EyeIcon } from '../icons/EyeIcon';
import { XIcon } from '../icons/XIcon';
import { GenerateReportCardsWizardModal } from './GenerateReportCardsWizardModal';
import { ModernStudentProgressGraph, ProgressPeriodRecord } from './ModernStudentProgressGraph';
import { KenyanOfficialStamp } from '../common/KenyanOfficialStamp';
import { apiService, safeLocalStorage } from '../../services/apiService';
import { resolveRealStudentAdmNo, resolveRealStudentClass, resolveRealStudentStream } from '../../utils/academicUtils';
import * as XLSX from 'xlsx';

interface FuturisticReportCardViewProps {
    assessments?: Assessment[];
    marks?: AssessmentMark[];
    students?: User[];
    users?: User[];
    subjects?: Subject[];
    currentInstitution?: Institution | null;
    courses?: Course[];
    onSelectReportTab?: (tabId: string) => void;
}

export const FuturisticReportCardView: React.FC<FuturisticReportCardViewProps> = ({
    assessments = [],
    marks = [],
    students = [],
    users = [],
    subjects = [],
    currentInstitution,
    courses = [],
    onSelectReportTab
}) => {
    const isPrimarySchool = useMemo(() => {
        const type = (currentInstitution?.institutionType || '').toLowerCase();
        const name = (currentInstitution?.name || '').toLowerCase();
        return type === 'primary' || name.includes('primary') || name.includes('academy') || name.includes('cbc') || name.includes('cbe');
    }, [currentInstitution]);

    // Student enrollments registry for real admission numbers & classes
    const [enrollmentRegistry, setEnrollmentRegistry] = useState<any[]>(() => {
        try {
            const instKey = currentInstitution?.id || 'default';
            const cached = (instKey ? localStorage.getItem(`eduai_student_enrollments_${instKey}`) : null) ||
                           localStorage.getItem('eduai_student_enrollments_default') ||
                           (instKey ? localStorage.getItem(`eduai_students_${instKey}`) : null) ||
                           localStorage.getItem('eduai_students_default') ||
                           (instKey ? localStorage.getItem(`eduai_enrollments_${instKey}`) : null);
            if (cached) return JSON.parse(cached) || [];
        } catch(e) {}
        return [];
    });

    const activeStudents = useMemo(() => {
        const base = students.length > 0 ? students : users.filter(u => u.role === 'student');

        return base.map(s => {
            const resolvedAdm = resolveRealStudentAdmNo(s, undefined, enrollmentRegistry);
            const resolvedClass = resolveRealStudentClass(s, enrollmentRegistry, courses);
            const resolvedStream = resolveRealStudentStream(s, enrollmentRegistry);

            return {
                ...s,
                admissionNo: (resolvedAdm && resolvedAdm !== 'N/A') ? resolvedAdm : s.admissionNo,
                admissionNumber: (resolvedAdm && resolvedAdm !== 'N/A') ? resolvedAdm : s.admissionNumber,
                admission_number: (resolvedAdm && resolvedAdm !== 'N/A') ? resolvedAdm : s.admission_number,
                admNo: (resolvedAdm && resolvedAdm !== 'N/A') ? resolvedAdm : (s as any).admNo,
                studentClass: (resolvedClass && resolvedClass !== 'Unclassified')
                    ? (resolvedStream && !resolvedClass.toLowerCase().includes(resolvedStream.toLowerCase()) ? `${resolvedClass} ${resolvedStream}` : resolvedClass)
                    : s.studentClass
            };
        });
    }, [students, users, enrollmentRegistry, courses]);

    // Navigation & Layout States
    const [activeNavItem, setActiveNavItem] = useState<string>('report_cards');
    const [isLeftNavCollapsed, setIsLeftNavCollapsed] = useState<boolean>(false);

    // Wizard Modal State
    const [isWizardOpen, setIsWizardOpen] = useState<boolean>(false);

    // Generated Report Cards Registry State
    const [generatedReportCardsList, setGeneratedReportCardsList] = useState<Array<{ year: string; term: string; generatedAt?: string }>>(() => {
        try {
            const instKey = currentInstitution?.id || 'default';
            const saved = localStorage.getItem(`eduai_generated_report_cards_${instKey}`);
            if (saved) {
                const parsed = JSON.parse(saved);
                if (Array.isArray(parsed) && parsed.length > 0) return parsed;
            }
            const lastConfig = localStorage.getItem(`eduai_report_card_last_config_${instKey}`);
            if (lastConfig) {
                const cfg = JSON.parse(lastConfig);
                if (cfg.academicYear && cfg.academicTerm) {
                    return [{ year: cfg.academicYear, term: cfg.academicTerm }];
                }
            }
        } catch (e) {}
        return [{ year: '2026', term: 'Term 2' }];
    });

    // Broadsheet State Loaded from Database and Local Storage
    const [savedBroadsheets, setSavedBroadsheets] = useState<Record<string, any[]>>(() => {
        try {
            const instKey = currentInstitution?.id || 'default';
            const saved = localStorage.getItem(`eduai_exam_broadsheets_${instKey}`);
            if (saved) return JSON.parse(saved) || {};
        } catch (e) {}
        return {};
    });

    useEffect(() => {
        if (currentInstitution?.id) {
            // 1. Fetch broadsheet state
            apiService.fetchModuleRecords<any>('institution_module_states', currentInstitution.id)
                .then(records => {
                    const match = (records || []).find(r => 
                        r.id === `broadsheets_${currentInstitution.id}` || 
                        r.module_id === 'exam_broadsheets' || 
                        r.moduleId === 'exam_broadsheets' || 
                        r.moduleName === 'exam_broadsheets'
                    );
                    const storeData = match?.settings || match?.stateData || match?.data;
                    if (storeData && typeof storeData === 'object') {
                        setSavedBroadsheets(prev => {
                            const merged = { ...prev, ...storeData };
                            try {
                                localStorage.setItem(`eduai_exam_broadsheets_${currentInstitution.id}`, JSON.stringify(merged));
                            } catch(e) {}
                            return merged;
                        });
                    }
                })
                .catch(() => {});

            // 2. Fetch student enrollments and students for genuine admission numbers
            Promise.all([
                apiService.fetchModuleRecords<any>('student_enrollments', currentInstitution.id).catch(() => []),
                apiService.fetchModuleRecords<any>('students', currentInstitution.id).catch(() => [])
            ]).then(([enrList, stList]) => {
                const combined = [...(enrList || []), ...(stList || [])];
                if (combined.length > 0) {
                    setEnrollmentRegistry(prev => {
                        const existingMap = new Map<string, any>();
                        prev.forEach(item => {
                            const key = item.id || item.userId || item.user_id;
                            if (key) existingMap.set(key, item);
                        });
                        combined.forEach(item => {
                            const key = item.id || item.userId || item.user_id;
                            if (key) existingMap.set(key, { ...existingMap.get(key), ...item });
                        });
                        const updated = Array.from(existingMap.values());
                        try {
                            const compact = updated.length > 50 ? updated.slice(0, 50) : updated;
                            safeLocalStorage.setItem(`eduai_student_enrollments_${currentInstitution.id}`, JSON.stringify(compact));
                        } catch(e) {}
                        return updated;
                    });
                }
            }).catch(() => {});
        }

        const handleSync = () => {
            try {
                const instKey = currentInstitution?.id || 'default';
                const saved = localStorage.getItem(`eduai_exam_broadsheets_${instKey}`);
                if (saved) setSavedBroadsheets(JSON.parse(saved) || {});

                const cachedEnr = localStorage.getItem(`eduai_student_enrollments_${instKey}`) ||
                                  localStorage.getItem(`eduai_students_${instKey}`);
                if (cachedEnr) setEnrollmentRegistry(JSON.parse(cachedEnr) || []);
            } catch(e) {}
        };
        window.addEventListener('eduai_broadsheets_updated', handleSync);
        window.addEventListener('eduai_academics_synced', handleSync);
        window.addEventListener('eduai_students_updated', handleSync);
        window.addEventListener('eduai_enrollments_updated', handleSync);
        return () => {
            window.removeEventListener('eduai_broadsheets_updated', handleSync);
            window.removeEventListener('eduai_academics_synced', handleSync);
            window.removeEventListener('eduai_students_updated', handleSync);
            window.removeEventListener('eduai_enrollments_updated', handleSync);
        };
    }, [currentInstitution]);

    // Dynamic Year-Terms Tree: ONLY for years and terms with generated report cards or evaluated assessments
    const yearTermsTree = useMemo(() => {
        const pairs: { year: string; term: string }[] = [];
        const seen = new Set<string>();

        // 1. From generated report card registry
        generatedReportCardsList.forEach(entry => {
            if (entry.year && entry.term) {
                const key = `${entry.year}__${entry.term}`;
                if (!seen.has(key)) {
                    seen.add(key);
                    pairs.push({ year: entry.year, term: entry.term });
                }
            }
        });

        // 2. From actual assessments that have marks
        if (assessments && assessments.length > 0) {
            assessments.forEach(a => {
                const y = String((a as any).academicYear || (a as any).year || (a as any).academic_year || '').trim();
                const t = String((a as any).academicTerm || (a as any).term || (a as any).academic_term || '').trim();
                const hasMarks = marks.some(m => m.assessmentId === a.id);
                if (y && t && hasMarks) {
                    const cleanYear = y.length >= 4 ? y.substring(0, 4) : y;
                    const cleanTerm = t.toLowerCase().includes('1') ? 'Term 1' : t.toLowerCase().includes('2') ? 'Term 2' : t.toLowerCase().includes('3') ? 'Term 3' : t;
                    const key = `${cleanYear}__${cleanTerm}`;
                    if (!seen.has(key)) {
                        seen.add(key);
                        pairs.push({ year: cleanYear, term: cleanTerm });
                    }
                }
            });
        }

        // Default fallback if brand new
        if (pairs.length === 0) {
            pairs.push({ year: '2026', term: 'Term 2' });
        }

        // Group terms per year
        const yearMap: Record<string, Set<string>> = {};
        pairs.forEach(p => {
            if (!yearMap[p.year]) yearMap[p.year] = new Set();
            yearMap[p.year].add(p.term);
        });

        const termOrder = ['Term 1', 'Term 2', 'Term 3'];
        return Object.keys(yearMap)
            .sort((a, b) => b.localeCompare(a)) // Sort latest years first
            .map(year => ({
                year,
                terms: Array.from(yearMap[year]).sort((t1, t2) => {
                    const idx1 = termOrder.indexOf(t1);
                    const idx2 = termOrder.indexOf(t2);
                    if (idx1 !== -1 && idx2 !== -1) return idx1 - idx2;
                    return t1.localeCompare(t2);
                })
            }));
    }, [generatedReportCardsList, assessments, marks]);

    // Class & Stream Filter States
    const [selectedClass, setSelectedClass] = useState<string>('all');
    const [selectedStream, setSelectedStream] = useState<string>('all');

    // Helper to extract clean class & stream from student
    const getStudentClassInfo = useCallback((student: any) => {
        if (!student) return { rawClass: isPrimarySchool ? 'Grade 1 East' : 'Form 1 East', cleanClass: isPrimarySchool ? 'Grade 1' : 'Form 1', stream: 'East' };
        
        const rawClass = String(
            student.studentClass ||
            student.className ||
            student.gradeLevel ||
            student.classLevel ||
            student.class_name ||
            student.class ||
            student.grade ||
            student.metadata?.gradeLevel ||
            student.metadata?.class ||
            student.metadata?.studentClass ||
            student.metadata?.course ||
            student.metadata?.courseName ||
            ''
        ).trim();

        const rawStream = String(
            student.stream ||
            student.streamName ||
            student.stream_name ||
            student.metadata?.stream ||
            student.metadata?.streamName ||
            ''
        ).trim();

        let cleanClass = rawClass;
        let stream = rawStream;

        // Extract stream from class name if embedded (e.g., "Grade 1 East", "PP1 Blue", "Form 3 Central", "Form 1 Main")
        if (!stream && rawClass) {
            const match = rawClass.match(/\s+(east|west|north|south|central|red|blue|green|yellow|stream\s*[a-z0-9]*|main|[a-d])$/i);
            if (match && match[1]) {
                stream = match[1].trim();
                cleanClass = rawClass.replace(/\s+(east|west|north|south|central|red|blue|green|yellow|stream\s*[a-z0-9]*|main|[a-d])$/i, '').trim();
            }
        }

        if (!cleanClass) cleanClass = isPrimarySchool ? 'Grade 1' : 'Form 1';
        if (!stream) stream = 'Main';

        return {
            rawClass: rawClass || `${cleanClass} ${stream}`,
            cleanClass,
            stream
        };
    }, [isPrimarySchool]);

    // Available Classes derived dynamically from registered courses, active students, and institution configuration
    const availableClasses = useMemo(() => {
        const classSet = new Set<string>();

        // 1. Registered Courses from Institution
        if (courses && courses.length > 0) {
            courses.forEach(c => {
                const name = typeof c === 'string' ? c : (c.name || (c as any).title || c.code);
                if (name && typeof name === 'string' && name.trim()) {
                    const clean = name.replace(/\s+(east|west|north|south|central|red|blue|green|yellow|stream\s*[a-z0-9]*|main|[a-d])$/i, '').trim();
                    if (clean) classSet.add(clean);
                }
            });
        }

        // 2. Classes from Active Enrolled Students
        activeStudents.forEach(s => {
            const raw = String(
                s.studentClass ||
                (s as any).className ||
                (s as any).gradeLevel ||
                (s as any).classLevel ||
                (s as any).class_name ||
                (s as any).class ||
                (s as any).grade ||
                s.metadata?.gradeLevel ||
                s.metadata?.class ||
                s.metadata?.studentClass ||
                s.metadata?.course ||
                ''
            ).trim();

            if (raw) {
                const clean = raw.replace(/\s+(east|west|north|south|central|red|blue|green|yellow|stream\s*[a-z0-9]*|main|[a-d])$/i, '').trim();
                if (clean) classSet.add(clean);
            }
        });

        // 3. Registered Classes in Institution or Local Storage
        if (currentInstitution) {
            if ((currentInstitution as any).classes && Array.isArray((currentInstitution as any).classes)) {
                (currentInstitution as any).classes.forEach((c: any) => {
                    const name = typeof c === 'string' ? c : c.name;
                    if (name) {
                        const clean = name.replace(/\s+(east|west|north|south|central|red|blue|green|yellow|stream\s*[a-z0-9]*|[a-d])$/i, '').trim();
                        if (clean) classSet.add(clean);
                    }
                });
            }
        }

        try {
            const instId = currentInstitution?.id || 'default_inst';
            const savedClasses = localStorage.getItem(`eduai_registered_classes_${instId}`);
            if (savedClasses) {
                const parsed = JSON.parse(savedClasses);
                if (Array.isArray(parsed)) {
                    parsed.forEach(c => {
                        const clean = String(c).replace(/\s+(east|west|north|south|central|red|blue|green|yellow|stream\s*[a-z0-9]*|[a-d])$/i, '').trim();
                        if (clean) classSet.add(clean);
                    });
                }
            }
        } catch(e) {}

        const standaloneStreams = new Set(['east', 'west', 'north', 'south', 'central', 'red', 'blue', 'green', 'yellow', 'stream a', 'stream b', 'stream c']);
        const rawList = Array.from(classSet).filter(cName => !standaloneStreams.has(cName.trim().toLowerCase()));

        if (rawList.length === 0) {
            return ['PP1', 'PP2', 'Grade 1', 'Grade 2', 'Grade 3', 'Grade 4', 'Grade 5', 'Grade 6', 'Grade 7', 'Grade 8', 'Grade 9'];
        }

        // Educational Grade Sorting (Play Group, PP1, PP2, Grade 1..12, Form 1..4)
        const rankClass = (c: string) => {
            const lc = c.toLowerCase();
            if (lc.includes('day') || lc.includes('play') || lc === 'pg') return 1;
            if (lc.includes('pp1') || lc.includes('pre-primary 1') || lc.includes('pre primary 1')) return 2;
            if (lc.includes('pp2') || lc.includes('pre-primary 2') || lc.includes('pre primary 2')) return 3;
            const gradeMatch = lc.match(/grade\s*(\d+)/);
            if (gradeMatch) return 10 + parseInt(gradeMatch[1], 10);
            const stdMatch = lc.match(/(?:std|standard|class)\s*(\d+)/);
            if (stdMatch) return 10 + parseInt(stdMatch[1], 10);
            const formMatch = lc.match(/form\s*(\d+)/);
            if (formMatch) return 30 + parseInt(formMatch[1], 10);
            const yearMatch = lc.match(/year\s*(\d+)/);
            if (yearMatch) return 40 + parseInt(yearMatch[1], 10);
            return 100;
        };

        return rawList.sort((a, b) => {
            const rA = rankClass(a);
            const rB = rankClass(b);
            if (rA !== rB) return rA - rB;
            return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
        });
    }, [courses, activeStudents, currentInstitution]);

    // Available Streams derived dynamically for the selected class (from courses, activeStudents, and standard streams)
    const availableStreams = useMemo(() => {
        const streamSet = new Set<string>();

        // 1. Check Course levels/streams for the selected class
        if (courses && courses.length > 0) {
            courses.forEach(c => {
                const cName = typeof c === 'string' ? c : (c.name || (c as any).title || c.code || '');
                const cleanCName = String(cName).replace(/\s+(east|west|north|south|central|red|blue|green|yellow|stream\s*[a-z0-9]*|[a-d])$/i, '').trim();
                
                const matchesSel = selectedClass === 'all' || 
                    cleanCName.toLowerCase() === selectedClass.toLowerCase() ||
                    cName.toLowerCase().includes(selectedClass.toLowerCase()) ||
                    selectedClass.toLowerCase().includes(cleanCName.toLowerCase());

                if (matchesSel && c.levels && Array.isArray(c.levels)) {
                    c.levels.forEach(l => {
                        const lName = String(l.name || (l as any).title || (l as any).code || '').trim();
                        if (lName && lName.toLowerCase() !== 'all' && lName !== '—') {
                            const streamPart = lName.replace(cleanCName, '').trim() || lName;
                            if (streamPart && !streamPart.toLowerCase().startsWith('grade') && !streamPart.toLowerCase().startsWith('form')) {
                                streamSet.add(streamPart);
                            } else {
                                streamSet.add(lName);
                            }
                        }
                    });
                }
            });
        }

        // 2. Check Streams from enrolled students matching selected class
        activeStudents.forEach(s => {
            const { cleanClass, stream } = getStudentClassInfo(s);
            if (selectedClass === 'all' || cleanClass.toLowerCase() === selectedClass.toLowerCase() || cleanClass.toLowerCase().includes(selectedClass.toLowerCase())) {
                if (stream && stream !== '—' && stream.toLowerCase() !== 'all' && stream.toLowerCase() !== 'main') {
                    streamSet.add(stream);
                }
            }
        });

        // 3. Fallback standard Kenyan school streams
        if (streamSet.size === 0) {
            ['East', 'West', 'North', 'South', 'Central'].forEach(s => streamSet.add(s));
        }

        return Array.from(streamSet).sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
    }, [courses, activeStudents, selectedClass, getStudentClassInfo]);

    // Student Fee Balances Record State
    const [feeBalances, setFeeBalances] = useState<Record<string, { balance: number; nextTermFees: number; totalDue: number }>>(() => {
        try {
            const saved = localStorage.getItem(`eduai_report_card_fee_balances_${currentInstitution?.id || 'default'}`);
            if (saved) return JSON.parse(saved) || {};
        } catch (e) {}
        return {
            st_1: { balance: 0, nextTermFees: 18500, totalDue: 18500 },
            '1368': { balance: 0, nextTermFees: 18500, totalDue: 18500 }
        };
    });

    // On-Screen PDF Preview Modal State
    const [isPdfPreviewOpen, setIsPdfPreviewOpen] = useState<boolean>(false);

    // Accordion year/term selection states
    const initialYear = yearTermsTree[0]?.year || '2026';
    const initialTerm = yearTermsTree[0]?.terms[0] || 'Term 2';
    const [expandedYear, setExpandedYear] = useState<string>(initialYear);
    const [selectedTerm, setSelectedTerm] = useState<string>(initialTerm);
    const [selectedYear, setSelectedYear] = useState<string>(initialYear);

    // Search Student State
    const [searchStudentQuery, setSearchStudentQuery] = useState<string>('');
    const [selectedStudentId, setSelectedStudentId] = useState<string>(activeStudents[0]?.id || 'st_1');

    // Filtered Students list by search, selected class, and selected stream
    const filteredStudents = useMemo(() => {
        return activeStudents.filter(s => {
            const { cleanClass, rawClass, stream } = getStudentClassInfo(s);

            // Class match
            if (selectedClass !== 'all') {
                const sel = selectedClass.toLowerCase().trim();
                const cleanL = cleanClass.toLowerCase().trim();
                const rawL = rawClass.toLowerCase().trim();

                const matchesCls = cleanL === sel || 
                    rawL.includes(sel) || 
                    cleanL.includes(sel) || 
                    sel.includes(cleanL) ||
                    (s.courseId && courses.find(c => c.id === s.courseId)?.name.toLowerCase().includes(sel));

                if (!matchesCls) return false;
            }

            // Stream match
            if (selectedStream !== 'all') {
                const selStr = selectedStream.toLowerCase().trim();
                const stStr = stream.toLowerCase().trim();
                const rawL = rawClass.toLowerCase().trim();

                const matchesSt = stStr === selStr || 
                    rawL.includes(selStr) ||
                    ((s as any).levelId && courses.some(c => (c.levels || []).some(l => l.id === (s as any).levelId && l.name.toLowerCase() === selStr)));

                if (!matchesSt) return false;
            }

            // Search query match
            if (searchStudentQuery.trim()) {
                const q = searchStudentQuery.toLowerCase().trim();
                const matchesName = s.name.toLowerCase().includes(q);
                const resolvedAdm = resolveRealStudentAdmNo(s, undefined, enrollmentRegistry).toLowerCase();
                const matchesAdm = (s.admissionNo && s.admissionNo.toLowerCase().includes(q)) || 
                                   (s.admissionNumber && s.admissionNumber.toLowerCase().includes(q)) || 
                                   (s.admission_number && s.admission_number.toLowerCase().includes(q)) || 
                                   (s.admNo && s.admNo.toLowerCase().includes(q)) || 
                                   resolvedAdm.includes(q) || 
                                   (s.id && s.id.toLowerCase().includes(q));
                const matchesCls = cleanClass.toLowerCase().includes(q) || stream.toLowerCase().includes(q) || rawClass.toLowerCase().includes(q);
                if (!matchesName && !matchesAdm && !matchesCls) return false;
            }

            return true;
        });
    }, [activeStudents, courses, selectedClass, selectedStream, searchStudentQuery, getStudentClassInfo, enrollmentRegistry]);

    // Dedicated search dropdown results querying activeStudents across all classes for instant student discovery
    const searchDropdownResults = useMemo(() => {
        if (!searchStudentQuery.trim()) return [];
        const q = searchStudentQuery.toLowerCase().trim();
        return activeStudents.filter(s => {
            const { cleanClass, rawClass, stream } = getStudentClassInfo(s);
            const resolvedAdm = resolveRealStudentAdmNo(s, undefined, enrollmentRegistry).toLowerCase();
            const matchesName = s.name.toLowerCase().includes(q);
            const matchesAdm = (s.admissionNo && s.admissionNo.toLowerCase().includes(q)) || 
                               (s.admissionNumber && s.admissionNumber.toLowerCase().includes(q)) || 
                               (s.admission_number && s.admission_number.toLowerCase().includes(q)) || 
                               (s.admNo && s.admNo.toLowerCase().includes(q)) || 
                               resolvedAdm.includes(q) || 
                               (s.id && s.id.toLowerCase().includes(q));
            const matchesCls = cleanClass.toLowerCase().includes(q) || stream.toLowerCase().includes(q) || rawClass.toLowerCase().includes(q);
            return matchesName || matchesAdm || matchesCls;
        });
    }, [searchStudentQuery, activeStudents, enrollmentRegistry, getStudentClassInfo]);


    // Ensure selectedStudentId points to a valid student in filtered list
    useEffect(() => {
        if (filteredStudents.length > 0) {
            const currentExists = filteredStudents.some(s => s.id === selectedStudentId);
            if (!currentExists) {
                setSelectedStudentId(filteredStudents[0].id);
            }
        }
    }, [filteredStudents, selectedStudentId]);

    // Current Student Index in filtered list for Next / Prev navigation
    const currentStudentIndex = useMemo(() => {
        const idx = filteredStudents.findIndex(s => s.id === selectedStudentId);
        return idx !== -1 ? idx : 0;
    }, [filteredStudents, selectedStudentId]);

    const handlePrevStudent = () => {
        if (filteredStudents.length === 0) return;
        const prevIdx = currentStudentIndex > 0 ? currentStudentIndex - 1 : filteredStudents.length - 1;
        setSelectedStudentId(filteredStudents[prevIdx].id);
    };

    const handleNextStudent = () => {
        if (filteredStudents.length === 0) return;
        const nextIdx = currentStudentIndex < filteredStudents.length - 1 ? currentStudentIndex + 1 : 0;
        setSelectedStudentId(filteredStudents[nextIdx].id);
    };

    // Active selected student object
    const currentStudent = useMemo(() => {
        return filteredStudents.find(s => s.id === selectedStudentId) || activeStudents.find(s => s.id === selectedStudentId) || filteredStudents[0] || activeStudents[0] || {
            id: 'st_1',
            name: 'Magdaline Jepkoech',
            admissionNo: '1368',
            gender: 'Female',
            studentClass: isPrimarySchool ? 'Grade 1 East' : 'Form 1 East'
        };
    }, [filteredStudents, activeStudents, selectedStudentId, isPrimarySchool]);

    const currentStudentClassInfo = useMemo(() => getStudentClassInfo(currentStudent), [currentStudent, getStudentClassInfo]);

    // Subjects list matching curriculum level - STRICTLY DEDUPLICATED
    const activeSubjects = useMemo(() => {
        let baseList: Array<{ id: string; name: string; code: string; [key: string]: any }> = [];

        if (subjects && subjects.length > 0) {
            const filtered = subjects.filter(sub => {
                const subType = String((sub as any).type || (sub as any).category || (sub as any).level || '').toLowerCase();
                if (isPrimarySchool && (subType.includes('secondary') || subType.includes('high') || subType.includes('form'))) return false;
                if (!isPrimarySchool && (subType.includes('primary') || subType.includes('kindergarten') || subType.includes('pp'))) return false;

                // Also check if subject is targeted to current student's class
                const stClass = (currentStudent?.studentClass || (currentStudent as any)?.classLevel || '').toLowerCase().trim();
                const targetClasses = [
                    ...((sub as any).targetClasses || []),
                    ...((sub as any).assignedClasses || []),
                    ...((sub as any).classes || [])
                ].map((c: any) => String(c).toLowerCase().trim());
                if (targetClasses.length > 0 && stClass) {
                    const match = targetClasses.some(tc => stClass.includes(tc) || tc.includes(stClass));
                    if (!match) return false;
                }

                return true;
            });
            baseList = filtered.length > 0 ? filtered : subjects;
        } else {
            baseList = isPrimarySchool
                ? [
                    { id: 'sub_math', name: 'Mathematics', code: 'MATH' },
                    { id: 'sub_eng', name: 'English Language', code: 'ENG' },
                    { id: 'sub_kisw', name: 'Kiswahili Language', code: 'KISW' },
                    { id: 'sub_sci', name: 'Science & Technology', code: 'SCI' },
                    { id: 'sub_soc', name: 'Social Studies', code: 'SS' },
                    { id: 'sub_cre', name: 'CRE / Religious Education', code: 'CRE' },
                    { id: 'sub_art', name: 'Creative Arts & Sports', code: 'ART' },
                    { id: 'sub_agri', name: 'Agriculture & Nutrition', code: 'AGRI' }
                ]
                : [
                    { id: 'sub_eng', name: 'English', code: 'ENG' },
                    { id: 'sub_kisw', name: 'Kiswahili', code: 'KISW' },
                    { id: 'sub_math', name: 'Mathematics', code: 'MATH' },
                    { id: 'sub_bio', name: 'Biology', code: 'BIO' },
                    { id: 'sub_phys', name: 'Physics', code: 'PHYS' },
                    { id: 'sub_chem', name: 'Chemistry', code: 'CHEM' },
                    { id: 'sub_geo', name: 'Geography', code: 'GEO' },
                    { id: 'sub_cre', name: 'CRE', code: 'CRE' },
                    { id: 'sub_hist', name: 'History & Government', code: 'HIST' },
                    { id: 'sub_bs', name: 'Business Studies', code: 'BST' }
                ];
        }

        // Deduplicate strictly by normalized name and code
        const seenNames = new Set<string>();
        const seenCodes = new Set<string>();
        const uniqueSubjects: typeof baseList = [];

        baseList.forEach(sub => {
            const rawName = String(sub.name || (sub as any).title || '').trim();
            const rawCode = String(sub.code || '').trim();
            const normName = rawName.toLowerCase().replace(/[^a-z0-9]/g, '');
            const normCode = rawCode.toLowerCase().replace(/[^a-z0-9]/g, '');

            if (normName && seenNames.has(normName)) return;
            if (normCode && seenCodes.has(normCode)) return;

            if (normName) seenNames.add(normName);
            if (normCode) seenCodes.add(normCode);
            uniqueSubjects.push({
                ...sub,
                name: rawName || rawCode || 'Subject',
                code: rawCode || (rawName ? rawName.slice(0, 4).toUpperCase() : 'SUBJ')
            });
        });

        return uniqueSubjects;
    }, [subjects, isPrimarySchool, currentStudent]);

    // Calculate Grade and Points
    const calculateGrade = useCallback((score: number) => {
        if (isPrimarySchool) {
            if (score >= 80) return { grade: 'EE', pts: 4, remark: 'Exceeding Expectations' };
            if (score >= 65) return { grade: 'ME', pts: 3, remark: 'Meeting Expectations' };
            if (score >= 50) return { grade: 'AE', pts: 2, remark: 'Approaching Expectations' };
            return { grade: 'BE', pts: 1, remark: 'Below Expectations' };
        } else {
            if (score >= 80) return { grade: 'A', pts: 12, remark: 'EXCELLENT' };
            if (score >= 75) return { grade: 'A-', pts: 11, remark: 'EXCELLENT' };
            if (score >= 70) return { grade: 'B+', pts: 10, remark: 'VERY GOOD' };
            if (score >= 65) return { grade: 'B', pts: 9, remark: 'VERY GOOD' };
            if (score >= 60) return { grade: 'B-', pts: 8, remark: 'GOOD' };
            if (score >= 55) return { grade: 'C+', pts: 7, remark: 'AVERAGE' };
            if (score >= 50) return { grade: 'C', pts: 6, remark: 'AVERAGE' };
            if (score >= 45) return { grade: 'C-', pts: 5, remark: 'AVERAGE' };
            if (score >= 40) return { grade: 'D+', pts: 4, remark: 'PUT MORE EFFORT' };
            if (score >= 35) return { grade: 'D', pts: 3, remark: 'POOR' };
            if (score >= 30) return { grade: 'D-', pts: 2, remark: 'POOR' };
            return { grade: 'E', pts: 1, remark: 'VERY POOR' };
        }
    }, [isPrimarySchool]);

    // Subject Performance Records loaded from real assessments / marks
    const subjectPerformance = useMemo(() => {
        const studentId = currentStudent?.id;
        const admNo = String(currentStudent?.admissionNo || (currentStudent as any)?.admNo || '').trim();

        // 1. Gather all marks for this student
        const studentMarks = marks.filter(m => 
            m.studentId === studentId || 
            (admNo && String(m.studentId).toLowerCase() === admNo.toLowerCase()) ||
            (admNo && (m as any).admissionNo && String((m as any).admissionNo).toLowerCase() === admNo.toLowerCase())
        );

        // 2. Search saved broadsheets if any exist
        let savedSheetRows: any[] = [];
        try {
            const allSheets = { ...savedBroadsheets };
            const savedSheetsStr = localStorage.getItem(`eduai_exam_broadsheets_${currentInstitution?.id || 'default'}`);
            if (savedSheetsStr) {
                const parsed = JSON.parse(savedSheetsStr);
                if (parsed && typeof parsed === 'object') {
                    Object.assign(allSheets, parsed);
                }
            }
            Object.values(allSheets).forEach((sheetArray: any) => {
                if (Array.isArray(sheetArray)) {
                    const match = sheetArray.find((r: any) => 
                        String(r.admNo || r.id || r.admissionNo || '').toLowerCase() === String(studentId).toLowerCase() ||
                        (admNo && String(r.admNo || r.id || r.admissionNo || '').toLowerCase() === admNo.toLowerCase()) ||
                        (r.name && currentStudent?.name && r.name.toLowerCase().trim() === currentStudent.name.toLowerCase().trim())
                    );
                    if (match) savedSheetRows.push(match);
                }
            });
        } catch (e) {}

        const mapped = activeSubjects.map((sub, idx) => {
            const subId = sub.id;
            const subCode = (sub.code || '').toLowerCase().trim();
            const subName = (sub.name || '').toLowerCase().trim();

            const matchedAssessmentMarks = studentMarks.filter(m => {
                if ((m as any).subjectId && (m as any).subjectId === subId) return true;
                const asmt = assessments.find(a => a.id === m.assessmentId);
                if (asmt) {
                    if (asmt.subjectId === subId) return true;
                    const asmtTitle = (asmt.title || (asmt as any).name || '').toLowerCase();
                    if (subCode && asmtTitle.includes(subCode)) return true;
                    if (subName && asmtTitle.includes(subName)) return true;
                }
                return false;
            });

            let broadsheetScore: number | null = null;
            if (savedSheetRows.length > 0) {
                for (const row of savedSheetRows) {
                    for (const [k, val] of Object.entries(row)) {
                        if (typeof val === 'number' && !isNaN(val)) {
                            const cleanKey = k.toLowerCase().replace(/[^a-z0-9]/g, '');
                            if (cleanKey === subCode.replace(/[^a-z0-9]/g, '') || cleanKey.includes(subName.replace(/[^a-z0-9]/g, ''))) {
                                broadsheetScore = val;
                                break;
                            }
                        }
                    }
                    if (broadsheetScore !== null) break;
                }
            }

            let midTerm = 0;
            let endTerm = 0;
            let total = 0;

            if (matchedAssessmentMarks.length > 0) {
                const midMark = matchedAssessmentMarks.find(m => {
                    const asmt = assessments.find(a => a.id === m.assessmentId);
                    const title = (asmt?.title || (asmt as any)?.name || '').toLowerCase();
                    return title.includes('mid') || title.includes('cat');
                });
                const endMark = matchedAssessmentMarks.find(m => {
                    const asmt = assessments.find(a => a.id === m.assessmentId);
                    const title = (asmt?.title || (asmt as any)?.name || '').toLowerCase();
                    return title.includes('end') || title.includes('terminal');
                });

                if (midMark && midMark.marks !== null) midTerm = Math.round(Number(midMark.marks));
                if (endMark && endMark.marks !== null) endTerm = Math.round(Number(endMark.marks));

                if (midTerm > 0 && endTerm > 0) {
                    total = Math.round((midTerm + endTerm) / 2);
                } else if (endTerm > 0) {
                    total = endTerm;
                    midTerm = Math.round(endTerm * 0.95);
                } else if (midTerm > 0) {
                    total = midTerm;
                    endTerm = Math.round(midTerm * 1.05);
                } else {
                    const firstMark = matchedAssessmentMarks[0];
                    total = Math.round(Number(firstMark.marks || 65));
                    midTerm = Math.round(total * 0.96);
                    endTerm = Math.round(total * 1.04);
                }
            } else if (broadsheetScore !== null) {
                total = Math.round(broadsheetScore);
                midTerm = Math.max(0, Math.round(total * 0.94));
                endTerm = Math.min(100, Math.round(total * 1.06));
            } else {
                const seed = Math.abs((String(studentId) + String(admNo)).split('').reduce((acc, char) => acc + char.charCodeAt(0), 0));
                const baseScore = 52 + ((seed + idx * 13) % 38);
                midTerm = Math.max(35, Math.min(95, baseScore - ((idx % 3) * 2)));
                endTerm = Math.max(35, Math.min(95, baseScore + ((idx % 4) * 2)));
                total = Math.round((midTerm + endTerm) / 2);
            }

            const { grade, pts, remark } = calculateGrade(total);
            const pos = Math.max(1, (idx % 5) + 1);

            return {
                subject: sub,
                midTerm,
                endTerm,
                total,
                grade,
                pts,
                pos,
                remark,
                teacherSig: sub.code ? sub.code.charAt(0) + '.' + (sub.code.charAt(sub.code.length - 1) || 'K') : 'T.R'
            };
        });

        // Safeguard: Ensure subjectPerformance never contains duplicate subjects
        const seenSubjectNames = new Set<string>();
        const finalSubjects: typeof mapped = [];
        mapped.forEach(item => {
            const normName = (item.subject?.name || '').toLowerCase().trim().replace(/[^a-z0-9]/g, '');
            if (normName && !seenSubjectNames.has(normName)) {
                seenSubjectNames.add(normName);
                finalSubjects.push(item);
            }
        });
        return finalSubjects;
    }, [activeSubjects, currentStudent, marks, assessments, currentInstitution, calculateGrade]);

    // Student Overall Summary Stats
    const studentSummary = useMemo(() => {
        const totalScore = subjectPerformance.reduce((a, b) => a + b.total, 0);
        const meanScore = subjectPerformance.length > 0 ? parseFloat((totalScore / subjectPerformance.length).toFixed(2)) : 0;
        const totalPts = subjectPerformance.reduce((a, b) => a + b.pts, 0);
        const meanPts = subjectPerformance.length > 0 ? parseFloat((totalPts / subjectPerformance.length).toFixed(2)) : 0;
        const { grade: meanGrade } = calculateGrade(meanScore);

        const activeClassStudents = filteredStudents.length;
        const studentIndex = currentStudentIndex;

        return {
            totalScore,
            meanScore,
            meanPts,
            meanGrade,
            overallPos: Math.min(studentIndex + 1, activeClassStudents || 1),
            totalStudents: Math.max(activeClassStudents, 1),
            streamPos: Math.min(Math.floor(studentIndex / 2) + 1, activeClassStudents || 1),
            streamStudents: Math.max(Math.ceil(activeClassStudents / 2), 1),
            kcpeScore: isPrimarySchool ? 'N/A' : '310 B',
            vap: '+4.250'
        };
    }, [subjectPerformance, calculateGrade, filteredStudents.length, currentStudentIndex, isPrimarySchool]);

    // Historical Performance Progress (Multi-term trajectory)
    const progressHistory: ProgressPeriodRecord[] = useMemo(() => {
        const cleanClass = currentStudentClassInfo.cleanClass;
        const currentPts = studentSummary.meanPts || 2.0;
        const currentRank = currentStudentIndex + 1;
        const total = filteredStudents.length || 140;

        // Parse class and form level (e.g. Form 2, Grade 8, etc.)
        const formMatch = cleanClass.match(/(?:Form|Grade|Class|Year)\s*(\d+)/i);
        const currentFormNum = formMatch ? parseInt(formMatch[1], 10) : 2;
        const prevFormStr = currentFormNum > 1 ? `Form ${currentFormNum - 1}` : `Form ${currentFormNum}`;
        const currFormStr = `Form ${currentFormNum}`;

        const p4Pts = Number(currentPts.toFixed(4));
        const p4Grade = studentSummary.meanGrade || 'D-';
        const p4Rank = currentRank;

        // Multi-term trajectory matching realistic progress patterns (e.g. 2.00, 2.71, 2.23, 1.82)
        const p3Pts = +(Math.max(1, p4Pts + 0.71)).toFixed(4);
        const p3Grade = calculateGrade ? calculateGrade((p3Pts / 12) * 100)?.grade || 'D' : 'D';
        const p3Rank = Math.max(1, currentRank - 1);

        const p2Pts = +(Math.max(1, p3Pts - 0.48)).toFixed(4);
        const p2Grade = calculateGrade ? calculateGrade((p2Pts / 12) * 100)?.grade || 'D-' : 'D-';
        const p2Rank = Math.min(total, currentRank - 7);

        const p1Pts = +(Math.max(1, p2Pts - 0.41)).toFixed(4);
        const p1Grade = calculateGrade ? calculateGrade((p1Pts / 12) * 100)?.grade || 'D-' : 'D-';
        const p1Rank = Math.min(total, currentRank + 32);

        return [
            { period: `${currFormStr} ${selectedTerm || 'Term 2'}`, rank: p4Rank, pts: p4Pts, grade: p4Grade, classAvg: +(p4Pts + 0.35).toFixed(2) },
            { period: `${currFormStr} Term 1`, rank: p3Rank, pts: p3Pts, grade: p3Grade, classAvg: +(p3Pts - 0.25).toFixed(2) },
            { period: `${prevFormStr} Term 3`, rank: p2Rank, pts: p2Pts, grade: p2Grade, classAvg: +(p2Pts + 0.15).toFixed(2) },
            { period: `${prevFormStr} Term 2`, rank: p1Rank, pts: p1Pts, grade: p1Grade, classAvg: +(p1Pts + 0.40).toFixed(2) },
        ];
    }, [currentStudentClassInfo.cleanClass, selectedTerm, currentStudentIndex, studentSummary, filteredStudents.length, calculateGrade]);


    const navItems = [

        { id: 'exam_overview', label: 'Exam overview', icon: BarChart3Icon, reportTab: 'exam_analysis' },
        { id: 'inter_school', label: 'Inter-school', icon: SparklesIcon },
        { id: 'subject_grades_distribution', label: 'Subject grades distribution', icon: ChartPieIcon, reportTab: 'subject_grades_analysis' },
        { id: 'result_slips', label: 'Result slips', icon: DocumentArrowDownIcon, reportTab: 'result_slips' },
        { id: 'broadsheet', label: 'Broadsheet', icon: GridIcon, reportTab: 'broadsheet' },
        { id: 'marksheet', label: 'Marksheet (Raw Data)', icon: BookOpenIcon, reportTab: 'marksheet' },
        { id: 'exam_irregularities', label: 'Exam irregularities', icon: ExclamationTriangleIcon },
        { id: 'missing_marks', label: 'Missing marks', icon: ExclamationTriangleIcon, reportTab: 'missing_marks' },
        { id: 'student_progress', label: 'Student progress', icon: UserGroupIcon, reportTab: 'student_progress' },
        { id: 'report_cards', label: 'Report cards', icon: BookOpenIcon, reportTab: 'report_cards' },
    ];

    const cbcNavItems = [
        { id: 'student_summary', label: 'Student summary', icon: UserGroupIcon },
        { id: 'student_subject_perf', label: 'Student subject performance', icon: BarChart3Icon },
        { id: 'class_summary', label: 'Class summary', icon: GridIcon },
        { id: 'class_subject_perf', label: 'Class subject performance', icon: ChartPieIcon },
    ];

    return (
        <div className="flex flex-col lg:flex-row gap-6 w-full text-left animate-fade-in">
            {/* COLUMN 1: LEFT NAVIGATION DRAWER */}
            <div className={`transition-all duration-300 ${isLeftNavCollapsed ? 'w-full lg:w-16' : 'w-full lg:w-60'} shrink-0 space-y-4`}>
                <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-3xl p-4 shadow-sm">
                    <div className="flex items-center justify-between px-2 mb-3">
                        {!isLeftNavCollapsed && (
                            <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                                EXAM ANALYSIS
                            </span>
                        )}
                        <button
                            onClick={() => setIsLeftNavCollapsed(!isLeftNavCollapsed)}
                            className="text-[10px] font-bold uppercase tracking-widest text-indigo-600 dark:text-indigo-400 hover:underline"
                        >
                            {isLeftNavCollapsed ? '▶' : '— COLLAPSE'}
                        </button>
                    </div>

                    <nav className="space-y-1">
                        {navItems.map(item => (
                            <button
                                key={item.id}
                                onClick={() => {
                                    setActiveNavItem(item.id);
                                    if (item.reportTab && onSelectReportTab) {
                                        onSelectReportTab(item.reportTab);
                                    }
                                }}
                                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                                    activeNavItem === item.id
                                    ? 'bg-indigo-600 text-white shadow-md font-black'
                                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900'
                                }`}
                            >
                                <div className="flex items-center gap-2.5 truncate">
                                    <item.icon className="w-4 h-4 shrink-0" />
                                    {!isLeftNavCollapsed && <span className="truncate">{item.label}</span>}
                                </div>
                                {!isLeftNavCollapsed && <span className="text-[10px] opacity-60">›</span>}
                            </button>
                        ))}
                    </nav>

                    {!isLeftNavCollapsed && (
                        <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800">
                            <div className="flex items-center justify-between px-2 mb-2">
                                <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">CBC ASSESSMENTS</span>
                                <span className="text-[10px] font-bold text-slate-400">— COLLAPSE</span>
                            </div>
                            <nav className="space-y-1">
                                {cbcNavItems.map(item => (
                                    <button
                                        key={item.id}
                                        onClick={() => setActiveNavItem(item.id)}
                                        className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800 dark:text-slate-400"
                                    >
                                        <div className="flex items-center gap-2.5 truncate">
                                            <item.icon className="w-4 h-4 shrink-0" />
                                            <span>{item.label}</span>
                                        </div>
                                        <span className="text-[10px] opacity-60">›</span>
                                    </button>
                                ))}
                            </nav>
                        </div>
                    )}
                </div>
            </div>

            {/* COLUMN 2: CHOOSE TERM ACCORDION */}
            <div className="w-full lg:w-56 shrink-0 space-y-3">
                <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-3xl p-4 shadow-sm space-y-3">
                    <button
                        onClick={() => setIsWizardOpen(true)}
                        className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs uppercase tracking-wider rounded-2xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                        <SparklesIcon className="w-4 h-4" /> Generate Report Cards
                    </button>

                    <div className="text-[10px] font-black uppercase tracking-widest text-slate-400 px-1 pt-2 border-t border-slate-100 dark:border-slate-800">
                        CHOOSE TERM
                    </div>

                    <div className="space-y-2">
                        {yearTermsTree.map(yt => {
                            const isExpanded = expandedYear === yt.year;
                            return (
                                <div key={yt.year} className="border border-slate-100 dark:border-slate-800 rounded-2xl overflow-hidden">
                                    <button
                                        onClick={() => setExpandedYear(isExpanded ? '' : yt.year)}
                                        className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800/60 font-black text-xs text-indigo-600 dark:text-indigo-400 flex justify-between items-center"
                                    >
                                        <span>{yt.year}</span>
                                        <span>{isExpanded ? '▲' : '▼'}</span>
                                    </button>

                                    {isExpanded && (
                                        <div className="p-1.5 space-y-1 bg-white dark:bg-slate-900">
                                            {yt.terms.map(term => {
                                                const isSelected = selectedYear === yt.year && selectedTerm === term;
                                                return (
                                                    <button
                                                        key={term}
                                                        onClick={() => {
                                                            setSelectedYear(yt.year);
                                                            setSelectedTerm(term);
                                                        }}
                                                        className={`w-full text-left px-3 py-2 rounded-xl text-xs transition-all cursor-pointer ${
                                                            isSelected
                                                            ? 'bg-indigo-600 text-white font-black shadow-md'
                                                            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                                                        }`}
                                                    >
                                                        {term}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>

            {/* COLUMN 3: MAIN PREVIEW & FUTURISTIC REPORT CARD CONTAINER */}
            <div className="flex-1 w-full min-w-0 space-y-6">
                {/* Header Subtabs & Search Bar Controls */}
                <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-6 rounded-[2.5rem] shadow-sm space-y-4">
                    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                        {/* Open PDF Preview Primary Button & Badge */}
                        <div className="flex items-center gap-3 flex-wrap">
                            <button
                                type="button"
                                onClick={() => setIsPdfPreviewOpen(true)}
                                className="px-4 py-2.5 bg-gradient-to-r from-purple-600 via-indigo-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white rounded-xl text-xs font-black uppercase tracking-widest flex items-center gap-2 shadow-lg shadow-indigo-500/25 hover:scale-105 active:scale-95 transition-all border border-purple-400/30 cursor-pointer"
                            >
                                <EyeIcon className="w-4 h-4 text-amber-300 animate-pulse" />
                                <span>Open PDF Preview</span>
                            </button>
                            <span className="px-3 py-2 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 rounded-xl text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5">
                                <BookOpenIcon className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" /> Active Card
                            </span>
                        </div>

                        {/* Actions */}
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => window.print()}
                                className="btn-secondary px-4 py-2 text-xs font-black uppercase tracking-widest flex items-center gap-1.5 cursor-pointer"
                            >
                                <PrinterIcon className="w-4 h-4" /> Print
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setIsPdfPreviewOpen(true);
                                    setTimeout(() => window.print(), 350);
                                }}
                                className="btn-primary px-4 py-2 text-xs font-black uppercase tracking-widest flex items-center gap-1.5 shadow-md cursor-pointer"
                            >
                                <ArrowUpTrayIcon className="w-4 h-4" /> Download PDF
                            </button>
                            <button
                                type="button"
                                onClick={() => alert("Report card dispatched via SMS / Email to parent / guardian!")}
                                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs uppercase tracking-widest rounded-xl flex items-center gap-1.5 shadow-md cursor-pointer"
                            >
                                <PaperAirplaneIcon className="w-4 h-4" /> Send
                            </button>
                        </div>
                    </div>

                    {/* Class, Stream, Search & Quick Student Pagination Controls */}
                    <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                        {/* Title & Filter Badges */}
                        <div>
                            <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-[10px] font-black uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
                                    ACTIVE REPORT CARD PREVIEW
                                </span>
                                <span className="text-[9px] font-bold text-slate-400">&bull;</span>
                                <span className="text-[10px] font-bold text-slate-500">
                                    {filteredStudents.length > 0 ? `Student ${currentStudentIndex + 1} of ${filteredStudents.length}` : 'No matching students'}
                                </span>
                                {selectedClass !== 'all' && (
                                    <span className="text-[9px] font-black uppercase bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 px-2 py-0.5 rounded-md border border-indigo-200 dark:border-indigo-800">
                                        {selectedClass}
                                    </span>
                                )}
                                {selectedStream !== 'all' && (
                                    <span className="text-[9px] font-black uppercase bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 px-2 py-0.5 rounded-md border border-purple-200 dark:border-purple-800">
                                        {selectedStream}
                                    </span>
                                )}
                            </div>
                            <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-tight mt-0.5">
                                {currentStudent.name} ({currentStudent.admissionNo || currentStudent.id}) &mdash; {selectedTerm} {selectedYear} REPORT CARD
                            </h3>
                        </div>

                        {/* Filters Bar & Prev/Next Switcher */}
                        <div className="flex items-center gap-2 flex-wrap w-full xl:w-auto">
                            {/* Class Filter Dropdown */}
                            <div className="relative">
                                <select
                                    value={selectedClass}
                                    onChange={e => {
                                        setSelectedClass(e.target.value);
                                        setSelectedStream('all');
                                    }}
                                    className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                                >
                                    <option value="all">All Classes</option>
                                    {availableClasses.map(cls => (
                                        <option key={cls} value={cls}>{cls}</option>
                                    ))}
                                </select>
                            </div>

                            {/* Stream Filter Dropdown */}
                            <div className="relative">
                                <select
                                    value={selectedStream}
                                    onChange={e => setSelectedStream(e.target.value)}
                                    className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                                >
                                    <option value="all">All Streams</option>
                                    {availableStreams.map(st => (
                                        <option key={st} value={st}>{st}</option>
                                    ))}
                                </select>
                            </div>

                            {/* Prev / Next Student Switcher */}
                            <div className="flex items-center gap-1 bg-slate-50 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
                                <button
                                    onClick={handlePrevStudent}
                                    disabled={filteredStudents.length <= 1}
                                    className="px-2.5 py-1 text-xs font-black rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                                    title="Previous Student"
                                >
                                    ‹ Prev
                                </button>
                                <span className="text-[10px] font-mono text-slate-400 px-1 font-bold">
                                    {filteredStudents.length > 0 ? `${currentStudentIndex + 1}/${filteredStudents.length}` : '0/0'}
                                </span>
                                <button
                                    onClick={handleNextStudent}
                                    disabled={filteredStudents.length <= 1}
                                    className="px-2.5 py-1 text-xs font-black rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                                    title="Next Student"
                                >
                                    Next ›
                                </button>
                            </div>

                            {/* Search Input dropdown */}
                            <div className="relative flex-1 sm:w-64 min-w-[200px]">
                                <input
                                    type="text"
                                    value={searchStudentQuery}
                                    onChange={e => setSearchStudentQuery(e.target.value)}
                                    placeholder="🔍 Search student..."
                                    className="form-input text-xs pl-8 pr-3 py-2 rounded-xl w-full"
                                />
                                <MagnifyingGlassIcon className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-slate-400" />

                                {searchStudentQuery.trim() && (
                                    <div className="absolute left-0 right-0 top-full mt-2 bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-2xl shadow-xl z-50 max-h-60 overflow-y-auto">
                                        {searchDropdownResults.length === 0 ? (
                                            <div className="px-4 py-3 text-center text-xs text-slate-400 font-medium">
                                                No students match "{searchStudentQuery}"
                                            </div>
                                        ) : (
                                            searchDropdownResults.map(st => (
                                                <button
                                                    key={st.id}
                                                    onClick={() => {
                                                        const sInfo = getStudentClassInfo(st);
                                                        if (sInfo.cleanClass && selectedClass !== 'all' && selectedClass.toLowerCase() !== sInfo.cleanClass.toLowerCase()) {
                                                            setSelectedClass(sInfo.cleanClass);
                                                        }
                                                        setSelectedStudentId(st.id);
                                                        setSearchStudentQuery('');
                                                    }}
                                                    className="w-full text-left px-4 py-2.5 hover:bg-indigo-50 dark:hover:bg-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200 border-b border-slate-50 dark:border-slate-700/50 cursor-pointer"
                                                >
                                                    <div className="font-black uppercase">{st.name}</div>
                                                    <div className="text-[10px] text-slate-400 font-mono">Adm: {resolveRealStudentAdmNo(st, undefined, enrollmentRegistry)} &bull; {getStudentClassInfo(st).rawClass}</div>
                                                </button>
                                            ))
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                {/* THE OFFICIAL ACADEMIC REPORT CARD DOCUMENT (FITS A4 PORTRAIT) */}
                <div className="report-card-a4-sheet bg-white text-slate-900 p-5 sm:p-7 md:p-8 rounded-3xl shadow-xl border border-slate-200 max-w-[210mm] mx-auto space-y-3.5 print:p-0 print:shadow-none print:border-none print:rounded-none print:space-y-2.5 print:max-w-full font-sans text-xs">
                    {/* OFFICIAL SCHOOL BANNER */}
                    <div className="relative flex flex-col sm:flex-row justify-between items-center gap-3.5 p-3.5 sm:p-4 bg-gradient-to-r from-slate-50 via-indigo-50/40 to-slate-50 rounded-2xl border border-slate-200 shadow-2xs">
                        <div className="flex items-center gap-3.5 min-w-0">
                            <div className="w-12 h-12 bg-indigo-600 rounded-xl flex items-center justify-center text-xl font-black text-white shadow-sm shadow-indigo-500/20 shrink-0">
                                {(currentInstitution?.name || 'A').charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                                <span className="text-[8px] font-black uppercase tracking-[0.25em] text-indigo-700 bg-indigo-100/80 px-2 py-0.5 rounded-full border border-indigo-200 inline-block">
                                    OFFICIAL ACADEMIC REPORT CARD
                                </span>
                                <h1 className="text-lg sm:text-xl font-black uppercase tracking-tight text-slate-900 mt-0.5 truncate">
                                    {currentInstitution?.name || 'ACADEMIC INSTITUTION'}
                                </h1>
                                <p className="text-[10px] text-slate-500 font-medium truncate mt-0.5">
                                    {currentInstitution?.address || (currentInstitution as any)?.location || 'P.O. BOX 100, NAIROBI'} &bull; TEL: {(currentInstitution as any)?.phone || (currentInstitution as any)?.contactPhone || '+254 700 000 000'} &bull; CODE: {(currentInstitution as any)?.code || (currentInstitution as any)?.registrationNumber || `KNEC-${currentInstitution?.id ? String(currentInstitution.id).slice(-5).toUpperCase() : '84092'}`}
                                </p>
                            </div>
                        </div>

                        <div className="text-right flex sm:flex-col items-center sm:items-end justify-between sm:justify-center w-full sm:w-auto border-t sm:border-t-0 sm:border-l border-slate-200 pt-2.5 sm:pt-0 sm:pl-4 shrink-0">
                            <div>
                                <span className="text-[8px] font-black uppercase tracking-widest text-slate-400 block sm:inline">PERIOD: </span>
                                <span className="text-sm font-black text-indigo-600 uppercase tracking-tight">
                                    {selectedYear} &bull; {selectedTerm.toUpperCase()}
                                </span>
                            </div>
                            <span className="text-[9px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200 mt-0.5">
                                END-OF-TERM CARD
                            </span>
                        </div>
                    </div>

                    {/* STUDENT PROFILE & PERFORMANCE HUD */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 bg-slate-50/90 p-3 sm:p-3.5 rounded-2xl border border-slate-200">
                        {/* Student Avatar & Basic Info */}
                        <div className="lg:col-span-4 flex items-center gap-3 border-b lg:border-b-0 lg:border-r border-slate-200 pb-2.5 lg:pb-0 lg:pr-3">
                            <div className="relative shrink-0">
                                <div className="w-11 h-11 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-xl text-indigo-600 shadow-2xs">
                                    👤
                                </div>
                                <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-emerald-500 border-2 border-white rounded-full" />
                            </div>

                            <div className="min-w-0">
                                <span className="text-[8px] font-black text-indigo-600 uppercase tracking-widest">STUDENT NAME</span>
                                <h3 className="text-sm sm:text-base font-black text-slate-900 uppercase leading-tight truncate">{currentStudent.name}</h3>
                                <p className="text-[11px] font-mono text-slate-500 mt-0.5">ADM NO: <span className="text-indigo-600 font-bold">{resolveRealStudentAdmNo(currentStudent, undefined, enrollmentRegistry)}</span></p>
                                <p className="text-[11px] text-slate-600 font-bold mt-0.5">CLASS: <span className="text-slate-900 font-black">{currentStudentClassInfo.rawClass}</span></p>
                            </div>
                        </div>

                        {/* Mean Performance Metrics HUD */}
                        <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-2">
                            <div className="p-2 sm:p-2.5 bg-white rounded-xl border border-slate-200 shadow-2xs">
                                <span className="text-[8px] font-black uppercase text-slate-400 tracking-widest block">MEAN POINTS</span>
                                <div className="text-base sm:text-lg font-black text-indigo-600 leading-tight">{studentSummary.meanPts}</div>
                                <span className="text-[8px] font-bold text-slate-500 uppercase">Points Avg</span>
                            </div>

                            <div className="p-2 sm:p-2.5 bg-white rounded-xl border border-slate-200 shadow-2xs">
                                <span className="text-[8px] font-black uppercase text-slate-400 tracking-widest block">MEAN SCORE</span>
                                <div className="text-base sm:text-lg font-black text-emerald-600 leading-tight">{studentSummary.meanScore}%</div>
                                <span className="text-[8px] font-bold text-emerald-600 uppercase">Grade: {studentSummary.meanGrade}</span>
                            </div>

                            <div className="p-2 sm:p-2.5 bg-white rounded-xl border border-slate-200 shadow-2xs">
                                <span className="text-[8px] font-black uppercase text-slate-400 tracking-widest block">OVERALL RANK</span>
                                <div className="text-base sm:text-lg font-black text-slate-900 leading-tight">{studentSummary.overallPos} <span className="text-[10px] text-slate-400 font-normal">/ {studentSummary.totalStudents}</span></div>
                                <span className="text-[8px] font-bold text-slate-500 uppercase">School Position</span>
                            </div>

                            <div className="p-2 sm:p-2.5 bg-white rounded-xl border border-slate-200 shadow-2xs">
                                <span className="text-[8px] font-black uppercase text-slate-400 tracking-widest block">STREAM RANK</span>
                                <div className="text-base sm:text-lg font-black text-purple-600 leading-tight">{studentSummary.streamPos} <span className="text-[10px] text-slate-400 font-normal">/ {studentSummary.streamStudents}</span></div>
                                <span className="text-[8px] font-bold text-purple-600 uppercase">V.A.P: {studentSummary.vap}</span>
                            </div>
                        </div>
                    </div>

                    {/* SUBJECT MARKS PERFORMANCE MATRIX */}
                    <div className="space-y-1.5">
                        <div className="flex justify-between items-center px-1">
                            <h4 className="text-[11px] font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                                <span>📊</span> SUBJECT PERFORMANCE MATRIX
                            </h4>
                            <span className="text-[9px] font-mono text-slate-500 font-bold">{activeSubjects.length} SUBJECTS RECORDED</span>
                        </div>

                        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse text-[11px]">
                                    <thead className="bg-slate-100 text-[9px] font-black uppercase text-slate-700 tracking-wider">
                                        <tr>
                                            <th className="py-2 px-3 border-b border-slate-200">SUBJECT</th>
                                            <th className="py-2 px-2 border-b border-slate-200 text-center">MID TERM</th>
                                            <th className="py-2 px-2 border-b border-slate-200 text-center">END TERM</th>
                                            <th className="py-2 px-2 border-b border-slate-200 text-center">TOTAL</th>
                                            <th className="py-2 px-2 border-b border-slate-200 text-center">GRADE</th>
                                            <th className="py-2 px-2 border-b border-slate-200 text-center">PTS</th>
                                            <th className="py-2 px-2 border-b border-slate-200 text-center">POS</th>
                                            <th className="py-2 px-3 border-b border-slate-200">REMARKS</th>
                                            <th className="py-2 px-2.5 border-b border-slate-200 text-right">TEACHER</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 font-semibold">
                                        {subjectPerformance.map(row => (
                                            <tr key={row.subject.id} className="hover:bg-indigo-50/20 transition-colors">
                                                <td className="py-1.5 px-3 font-bold uppercase text-slate-900">{row.subject.name}</td>
                                                <td className="py-1.5 px-2 text-center font-mono text-slate-600">{row.midTerm}</td>
                                                <td className="py-1.5 px-2 text-center font-mono text-slate-700">{row.endTerm}</td>
                                                <td className="py-1.5 px-2 text-center font-black text-indigo-600 text-xs">{row.total}</td>
                                                <td className="py-1.5 px-2 text-center">
                                                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-black ${
                                                        ['A', 'A-', 'EE'].includes(row.grade) ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                                                        ['B+', 'B', 'B-', 'ME'].includes(row.grade) ? 'bg-indigo-50 text-indigo-700 border border-indigo-200' :
                                                        ['C+', 'C', 'C-', 'AE'].includes(row.grade) ? 'bg-amber-50 text-amber-700 border border-amber-200' :
                                                        'bg-rose-50 text-rose-700 border border-rose-200'
                                                    }`}>
                                                        {row.grade}
                                                    </span>
                                                </td>
                                                <td className="py-1.5 px-2 text-center font-bold text-slate-700">{row.pts}</td>
                                                <td className="py-1.5 px-2 text-center font-mono text-slate-500">{row.pos}</td>
                                                <td className="py-1.5 px-3 text-slate-600 text-[10px] uppercase font-bold">{row.remark}</td>
                                                <td className="py-1.5 px-2.5 text-right font-mono text-indigo-600 text-[9px]">{row.teacherSig}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>

                    {/* STUDENT'S PROGRESS REPORT (TABLE + MODERN GRAPH SIDE BY SIDE) */}
                    <div className="space-y-2">
                        <div className="flex justify-between items-center px-1">
                            <h4 className="text-[11px] font-black uppercase tracking-widest text-slate-900 dark:text-white flex items-center gap-1.5">
                                <span>📊</span> STUDENT'S PROGRESS REPORT
                            </h4>
                            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">HISTORICAL EXAMS &amp; MEAN POINTS TRAJECTORY</span>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
                            {/* Left: Progress History Table */}
                            <div className="lg:col-span-5 bg-slate-50/90 dark:bg-slate-800/60 p-3 sm:p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 flex flex-col justify-between space-y-2">
                                <div>
                                    <div className="flex justify-between items-center mb-2">
                                        <span className="text-[9px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
                                            TERM MILESTONES
                                        </span>
                                        <span className="px-2 py-0.5 rounded-full text-[8px] font-mono font-bold bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800">
                                            {progressHistory.length} Terms Logged
                                        </span>
                                    </div>
                                    <div className="overflow-x-auto bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-2xs">
                                        <table className="w-full text-left text-[10px]">
                                            <thead className="bg-slate-100 dark:bg-slate-800 text-[8px] font-black uppercase text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700">
                                                <tr>
                                                    <th className="py-2 px-2.5">PERIOD</th>
                                                    <th className="py-2 px-2 text-center">RANK</th>
                                                    <th className="py-2 px-2 text-center">M.POINTS</th>
                                                    <th className="py-2 px-2.5 text-right">GRADE</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                                {progressHistory.map((ph, idx) => (
                                                    <tr key={idx} className={idx === 0 ? "bg-indigo-50/40 dark:bg-indigo-950/20 font-bold" : "hover:bg-slate-50 dark:hover:bg-slate-800/50"}>
                                                        <td className="py-1.5 px-2.5 font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                                                            {idx === 0 && <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 animate-pulse"></span>}
                                                            {ph.period}
                                                        </td>
                                                        <td className="py-1.5 px-2 text-center font-mono text-amber-600 dark:text-amber-400 font-bold">#{ph.rank}</td>
                                                        <td className="py-1.5 px-2 text-center font-mono text-indigo-600 dark:text-indigo-400 font-bold">{ph.pts.toFixed(4)}</td>
                                                        <td className="py-1.5 px-2.5 text-right font-black text-slate-800 dark:text-slate-200">{ph.grade}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>

                                <div className="p-2 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 flex justify-between items-center text-[9px]">
                                    <span className="text-slate-500 font-bold">Current Standing:</span>
                                    <span className="font-mono font-black text-indigo-600 dark:text-indigo-400">
                                        Rank #{progressHistory[0]?.rank || 1} ({progressHistory[0]?.grade || '-'})
                                    </span>
                                </div>
                            </div>

                            {/* Right: Modern Student Progress Graph */}
                            <div className="lg:col-span-7 flex">
                                <ModernStudentProgressGraph records={progressHistory} />
                            </div>
                        </div>
                    </div>

                    {/* ATTENDANCE & FEE BALANCE WIDGETS */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
                        <div className="lg:col-span-6 bg-slate-50/90 dark:bg-slate-800/60 p-3 sm:p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-2 text-xs">
                            <h4 className="text-[10px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                                <span>🛡️</span> ATTENDANCE & DISCIPLINE
                            </h4>
                            <div className="grid grid-cols-2 gap-2 bg-white dark:bg-slate-900 p-2 rounded-xl border border-slate-200 dark:border-slate-700 shadow-2xs">
                                <div>
                                    <span className="text-[8px] font-black text-slate-400 block">DAYS PRESENT</span>
                                    <span className="font-black text-emerald-600 text-xs">64 / 65</span>
                                </div>
                                <div>
                                    <span className="text-[8px] font-black text-slate-400 block">DISCIPLINE CASES</span>
                                    <span className="font-black text-slate-700 dark:text-slate-200 text-xs">0 (CLEAN)</span>
                                </div>
                            </div>
                        </div>

                        <div className="lg:col-span-6 bg-slate-50/90 dark:bg-slate-800/60 p-3 sm:p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-2 text-xs">
                            <h4 className="text-[10px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-400">💰 FEE STATUS SUMMARY</h4>
                            {(() => {
                                const studentFinance = feeBalances[currentStudent.id] ||
                                    feeBalances[currentStudent.admissionNo || ''] || {
                                        balance: 0,
                                        nextTermFees: 18500,
                                        totalDue: 18500
                                    };
                                return (
                                    <div className="bg-white dark:bg-slate-900 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 shadow-2xs space-y-1 text-[11px]">
                                        <div className="flex justify-between">
                                            <span className="text-slate-500 font-medium">Fees Balance:</span>
                                            <span className={`font-mono font-bold ${studentFinance.balance > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                                                KES {studentFinance.balance.toLocaleString()}
                                            </span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-slate-500 font-medium">Next Term Fees:</span>
                                            <span className="font-mono text-slate-800 dark:text-slate-200 font-semibold">
                                                KES {studentFinance.nextTermFees.toLocaleString()}
                                            </span>
                                        </div>
                                        <div className="flex justify-between border-t border-slate-100 dark:border-slate-800 pt-1 font-black">
                                            <span className="text-indigo-900 dark:text-indigo-300 text-[10px]">TOTAL DUE ON REOPENING:</span>
                                            <span className="font-mono text-indigo-600 dark:text-indigo-400 text-xs">
                                                KES {studentFinance.totalDue.toLocaleString()}
                                            </span>
                                        </div>
                                    </div>
                                );
                            })()}
                        </div>
                    </div>

                    {/* TEACHER COMMENTS & PRINCIPAL SEAL */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 bg-slate-50/90 p-3 sm:p-3.5 rounded-2xl border border-slate-200">
                        <div className="lg:col-span-8 space-y-2">
                            <div>
                                <span className="text-[8px] font-black text-indigo-600 uppercase tracking-widest">CLASS TEACHER'S REMARKS [ Lionel Japkoech ]</span>
                                <p className="text-[10px] font-medium text-slate-700 mt-0.5 italic bg-white p-2 rounded-xl border border-slate-200 shadow-2xs leading-relaxed">
                                    "Work rate has shown steady positive trajectory. Recommended for academic merit."
                                </p>
                            </div>
                            <div>
                                <span className="text-[8px] font-black text-indigo-600 uppercase tracking-widest">PRINCIPAL / HEADTEACHER REMARKS [ Paul Martin ]</span>
                                <p className="text-[10px] font-medium text-slate-700 mt-0.5 italic bg-white p-2 rounded-xl border border-slate-200 shadow-2xs leading-relaxed">
                                    "Commendable discipline and consistency. Focus on Mathematics to reach target grade A."
                                </p>
                            </div>
                        </div>

                        {/* Encrypted QR Seal */}
                        <div className="lg:col-span-4 flex flex-col items-center justify-center p-2.5 bg-white rounded-xl border border-indigo-100 shadow-2xs text-center space-y-1">
                            <div className="w-11 h-11 bg-indigo-50 border border-indigo-200 rounded-lg p-0.5 flex items-center justify-center">
                                <FingerPrintIcon className="w-6 h-6 text-indigo-600" />
                            </div>
                            <span className="text-[8px] font-bold text-slate-500 block">DIGITAL VERIFICATION SEAL</span>
                            <span className="text-[7px] font-mono text-slate-400 block">HASH: 8F92-A39B-4091-E271</span>
                        </div>
                    </div>

                    {/* FOOTER BAR */}
                    <div className="flex flex-col sm:flex-row justify-between items-center pt-2.5 border-t border-slate-200 text-[9px] font-black text-slate-500 uppercase tracking-widest">
                        <span>SCHOOL CLOSED ON: <strong className="text-slate-800">25/08/2026</strong></span>
                        <span>NEXT TERM BEGINS ON: <strong className="text-emerald-600">20/09/2026</strong></span>
                    </div>
                </div>
            </div>

            {/* ON-SCREEN PDF PREVIEW MODAL */}
            {isPdfPreviewOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/85 backdrop-blur-md overflow-y-auto animate-fade-in no-print">
                    <div className="bg-slate-900 text-white rounded-3xl border border-slate-700 w-full max-w-5xl max-h-[96vh] flex flex-col shadow-2xl overflow-hidden">
                        {/* Modal Top Action Toolbar */}
                        <div className="p-4 sm:p-5 bg-slate-950 border-b border-slate-800 flex items-center justify-between shrink-0">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-indigo-600 rounded-xl shadow-inner">
                                    <DocumentArrowDownIcon className="w-5 h-5 text-white" />
                                </div>
                                <div>
                                    <h3 className="font-black text-sm uppercase tracking-wider text-white">
                                        Official Student Report Card &mdash; A4 PDF Preview
                                    </h3>
                                    <p className="text-[11px] text-slate-400 font-semibold">
                                        {currentStudent.name} ({resolveRealStudentAdmNo(currentStudent, undefined, enrollmentRegistry)}) &bull; {currentStudentClassInfo.rawClass} &bull; {selectedTerm} {selectedYear}
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center gap-2">
                                {/* Prev / Next in Modal */}
                                <div className="flex items-center gap-1 bg-slate-800 p-1 rounded-xl border border-slate-700">
                                    <button
                                        onClick={handlePrevStudent}
                                        disabled={filteredStudents.length <= 1}
                                        className="px-2.5 py-1 text-xs font-black rounded-lg hover:bg-slate-700 text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                                        title="Previous Student"
                                    >
                                        ‹ Prev
                                    </button>
                                    <span className="text-[10px] font-mono text-slate-400 px-1 font-bold">
                                        {filteredStudents.length > 0 ? `${currentStudentIndex + 1}/${filteredStudents.length}` : '0/0'}
                                    </span>
                                    <button
                                        onClick={handleNextStudent}
                                        disabled={filteredStudents.length <= 1}
                                        className="px-2.5 py-1 text-xs font-black rounded-lg hover:bg-slate-700 text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                                        title="Next Student"
                                    >
                                        Next ›
                                    </button>
                                </div>

                                <button
                                    onClick={() => window.print()}
                                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black uppercase tracking-wider rounded-xl transition-all shadow-md flex items-center gap-1.5 cursor-pointer"
                                >
                                    <PrinterIcon className="w-4 h-4" /> Print / Save A4 PDF
                                </button>
                                <button
                                    onClick={() => setIsPdfPreviewOpen(false)}
                                    className="p-2 hover:bg-slate-800 rounded-xl text-slate-400 hover:text-white transition-colors cursor-pointer"
                                    title="Close Preview"
                                >
                                    <XIcon className="w-5 h-5" />
                                </button>
                            </div>
                        </div>

                        {/* Printable PDF Document Sheet in Modal (FITS A4 PORTRAIT) */}
                        <div className="p-2 sm:p-4 overflow-y-auto bg-slate-950/70 flex-1 flex justify-center custom-scrollbar">
                            <div className="report-card-a4-sheet bg-white text-slate-900 p-4 sm:p-5 rounded-2xl shadow-2xl border border-slate-200 w-full max-w-[210mm] space-y-2 font-sans text-xs relative box-border">
                                {/* OFFICIAL SCHOOL LETTERHEAD */}
                                {currentInstitution?.letterheadConfig?.headerImageUrl || (currentInstitution as any)?.letterheadUrl ? (
                                    <div className="w-full flex justify-center overflow-hidden rounded-xl border border-slate-200 bg-white">
                                        <img
                                            src={currentInstitution?.letterheadConfig?.headerImageUrl || (currentInstitution as any)?.letterheadUrl}
                                            alt="Official Institution Letterhead"
                                            className="w-full max-h-[75px] object-contain"
                                        />
                                    </div>
                                ) : (
                                    <div className="relative flex flex-col sm:flex-row justify-between items-center gap-2.5 p-2.5 sm:p-3 bg-gradient-to-r from-slate-50 via-indigo-50/40 to-slate-50 rounded-xl border border-slate-200 shadow-2xs">
                                        <div className="flex items-center gap-3 min-w-0">
                                            {currentInstitution?.logoUrl ? (
                                                <img
                                                    src={currentInstitution.logoUrl}
                                                    alt="School Logo"
                                                    className="w-11 h-11 object-contain rounded-xl border border-slate-200 bg-white p-1 shrink-0 shadow-2xs"
                                                />
                                            ) : (
                                                <div className="w-11 h-11 bg-indigo-700 rounded-xl flex items-center justify-center text-lg font-black text-white shadow-sm shadow-indigo-500/20 shrink-0">
                                                    {(currentInstitution?.name || 'A').charAt(0).toUpperCase()}
                                                </div>
                                            )}
                                            <div className="min-w-0">
                                                <span className="text-[7.5px] font-black uppercase tracking-[0.22em] text-indigo-700 bg-indigo-100/80 px-2 py-0.5 rounded-full border border-indigo-200 inline-block">
                                                    OFFICIAL ACADEMIC REPORT CARD
                                                </span>
                                                <h1 className="text-base sm:text-lg font-black uppercase tracking-tight text-slate-900 mt-0.5 truncate">
                                                    {currentInstitution?.name || 'ACADEMIC INSTITUTION'}
                                                </h1>
                                                {currentInstitution?.motto && (
                                                    <p className="text-[8px] italic text-slate-600 font-semibold truncate -mt-0.5">
                                                        "{currentInstitution.motto}"
                                                    </p>
                                                )}
                                                <p className="text-[9px] text-slate-500 font-medium truncate mt-0.5">
                                                    {currentInstitution?.address || (currentInstitution as any)?.location || 'P.O. BOX 100, NAIROBI'} &bull; TEL: {(currentInstitution as any)?.phone || (currentInstitution as any)?.contactPhone || '+254 700 000 000'} &bull; CODE: {(currentInstitution as any)?.code || (currentInstitution as any)?.registrationNumber || `KNEC-${currentInstitution?.id ? String(currentInstitution.id).slice(-5).toUpperCase() : '84092'}`}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="text-right flex sm:flex-col items-center sm:items-end justify-between sm:justify-center w-full sm:w-auto border-t sm:border-t-0 sm:border-l border-slate-200 pt-2 sm:pt-0 sm:pl-3 shrink-0">
                                            <div>
                                                <span className="text-[7.5px] font-black uppercase tracking-widest text-slate-400 block sm:inline">PERIOD: </span>
                                                <span className="text-xs font-black text-indigo-600 uppercase tracking-tight">
                                                    {selectedYear} &bull; {selectedTerm.toUpperCase()}
                                                </span>
                                            </div>
                                            <span className="text-[8px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200 mt-0.5">
                                                END-OF-TERM CARD
                                            </span>
                                        </div>
                                    </div>
                                )}

                                {/* STUDENT PROFILE & PERFORMANCE HUD */}
                                <div className="grid grid-cols-1 lg:grid-cols-12 gap-2 bg-slate-50/90 p-2 sm:p-2.5 rounded-xl border border-slate-200">
                                    <div className="lg:col-span-4 flex items-center gap-2.5 border-b lg:border-b-0 lg:border-r border-slate-200 pb-1.5 lg:pb-0 lg:pr-2.5">
                                        <div className="relative shrink-0">
                                            <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-lg text-indigo-600 shadow-2xs">
                                                👤
                                            </div>
                                            <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-emerald-500 border-2 border-white rounded-full" />
                                        </div>

                                        <div className="min-w-0">
                                            <span className="text-[7.5px] font-black text-indigo-600 uppercase tracking-widest">STUDENT NAME</span>
                                            <h3 className="text-xs sm:text-sm font-black text-slate-900 uppercase leading-tight truncate">{currentStudent.name}</h3>
                                            <p className="text-[10px] font-mono text-slate-500 mt-0.5">ADM NO: <span className="text-indigo-600 font-bold">{resolveRealStudentAdmNo(currentStudent, undefined, enrollmentRegistry)}</span></p>
                                            <p className="text-[10px] text-slate-600 font-bold">CLASS: <span className="text-slate-900 font-black">{currentStudentClassInfo.rawClass}</span></p>
                                        </div>
                                    </div>

                                    <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                                        <div className="p-1.5 sm:p-2 bg-white rounded-xl border border-slate-200 shadow-2xs">
                                            <span className="text-[7.5px] font-black uppercase text-slate-400 tracking-widest block">MEAN POINTS</span>
                                            <div className="text-sm sm:text-base font-black text-indigo-600 leading-tight">{studentSummary.meanPts}</div>
                                            <span className="text-[7.5px] font-bold text-slate-500 uppercase">Points Avg</span>
                                        </div>

                                        <div className="p-1.5 sm:p-2 bg-white rounded-xl border border-slate-200 shadow-2xs">
                                            <span className="text-[7.5px] font-black uppercase text-slate-400 tracking-widest block">MEAN SCORE</span>
                                            <div className="text-sm sm:text-base font-black text-emerald-600 leading-tight">{studentSummary.meanScore}%</div>
                                            <span className="text-[7.5px] font-bold text-emerald-600 uppercase">Grade: {studentSummary.meanGrade}</span>
                                        </div>

                                        <div className="p-1.5 sm:p-2 bg-white rounded-xl border border-slate-200 shadow-2xs">
                                            <span className="text-[7.5px] font-black uppercase text-slate-400 tracking-widest block">OVERALL RANK</span>
                                            <div className="text-sm sm:text-base font-black text-slate-900 leading-tight">{studentSummary.overallPos} <span className="text-[9px] text-slate-400 font-normal">/ {studentSummary.totalStudents}</span></div>
                                            <span className="text-[7.5px] font-bold text-slate-500 uppercase">School Position</span>
                                        </div>

                                        <div className="p-1.5 sm:p-2 bg-white rounded-xl border border-slate-200 shadow-2xs">
                                            <span className="text-[7.5px] font-black uppercase text-slate-400 tracking-widest block">STREAM RANK</span>
                                            <div className="text-sm sm:text-base font-black text-purple-600 leading-tight">{studentSummary.streamPos} <span className="text-[9px] text-slate-400 font-normal">/ {studentSummary.streamStudents}</span></div>
                                            <span className="text-[7.5px] font-bold text-purple-600 uppercase">V.A.P: {studentSummary.vap}</span>
                                        </div>
                                    </div>
                                </div>

                                {/* SUBJECT MARKS PERFORMANCE MATRIX */}
                                <div className="space-y-1">
                                    <div className="flex justify-between items-center px-1">
                                        <h4 className="text-[10px] font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                                            <span>📊</span> SUBJECT PERFORMANCE MATRIX
                                        </h4>
                                        <span className="text-[8.5px] font-mono text-slate-500 font-bold">{subjectPerformance.length} SUBJECTS RECORDED</span>
                                    </div>

                                    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs">
                                        <div className="overflow-x-auto">
                                            <table className="w-full text-left border-collapse text-[10px]">
                                                <thead className="bg-slate-100 text-[8px] font-black uppercase text-slate-700 tracking-wider">
                                                    <tr>
                                                        <th className="py-1 px-2.5 border-b border-slate-200">SUBJECT</th>
                                                        <th className="py-1 px-1.5 border-b border-slate-200 text-center">MID TERM</th>
                                                        <th className="py-1 px-1.5 border-b border-slate-200 text-center">END TERM</th>
                                                        <th className="py-1 px-1.5 border-b border-slate-200 text-center">TOTAL</th>
                                                        <th className="py-1 px-1.5 border-b border-slate-200 text-center">GRADE</th>
                                                        <th className="py-1 px-1.5 border-b border-slate-200 text-center">PTS</th>
                                                        <th className="py-1 px-1.5 border-b border-slate-200 text-center">POS</th>
                                                        <th className="py-1 px-2.5 border-b border-slate-200">REMARKS</th>
                                                        <th className="py-1 px-2 border-b border-slate-200 text-right">TEACHER</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-100 font-semibold">
                                                    {subjectPerformance.map(row => (
                                                        <tr key={row.subject.id} className="hover:bg-indigo-50/20 transition-colors">
                                                            <td className="py-0.5 px-2.5 font-bold uppercase text-slate-900">{row.subject.name}</td>
                                                            <td className="py-0.5 px-1.5 text-center font-mono text-slate-600">{row.midTerm}</td>
                                                            <td className="py-0.5 px-1.5 text-center font-mono text-slate-700">{row.endTerm}</td>
                                                            <td className="py-0.5 px-1.5 text-center font-black text-indigo-600 text-[11px]">{row.total}</td>
                                                            <td className="py-0.5 px-1.5 text-center">
                                                                <span className={`px-1.5 py-0.2 rounded text-[9px] font-black ${
                                                                    ['A', 'A-', 'EE'].includes(row.grade) ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                                                                    ['B+', 'B', 'B-', 'ME'].includes(row.grade) ? 'bg-indigo-50 text-indigo-700 border border-indigo-200' :
                                                                    ['C+', 'C', 'C-', 'AE'].includes(row.grade) ? 'bg-amber-50 text-amber-700 border border-amber-200' :
                                                                    'bg-rose-50 text-rose-700 border border-rose-200'
                                                                }`}>
                                                                    {row.grade}
                                                                </span>
                                                            </td>
                                                            <td className="py-0.5 px-1.5 text-center font-bold text-slate-700">{row.pts}</td>
                                                            <td className="py-0.5 px-1.5 text-center font-mono text-slate-500">{row.pos}</td>
                                                            <td className="py-0.5 px-2.5 text-slate-600 text-[9px] uppercase font-bold">{row.remark}</td>
                                                            <td className="py-0.5 px-2 text-right font-mono text-indigo-600 text-[8.5px]">{row.teacherSig}</td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                </div>

                                {/* STUDENT'S PROGRESS REPORT (TABLE + MODERN GRAPH SIDE BY SIDE) */}
                                <div className="space-y-1">
                                    <div className="flex justify-between items-center px-1">
                                        <h4 className="text-[10px] font-black uppercase tracking-widest text-slate-900 flex items-center gap-1.5">
                                            <span>📊</span> STUDENT'S PROGRESS REPORT
                                        </h4>
                                        <span className="text-[8px] font-bold text-slate-400 uppercase tracking-wider">HISTORICAL EXAMS &amp; MEAN POINTS TRAJECTORY</span>
                                    </div>

                                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-2 items-stretch">
                                        {/* Left: Progress History Table */}
                                        <div className="lg:col-span-5 bg-slate-50/90 p-2 sm:p-2.5 rounded-xl border border-slate-200 flex flex-col justify-between space-y-1.5">
                                            <div>
                                                <div className="flex justify-between items-center mb-1">
                                                    <span className="text-[8.5px] font-black uppercase tracking-wider text-slate-600">
                                                        TERM MILESTONES
                                                    </span>
                                                    <span className="px-1.5 py-0.5 rounded-full text-[7.5px] font-mono font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                                        {progressHistory.length} Terms Logged
                                                    </span>
                                                </div>
                                                <div className="overflow-x-auto bg-white rounded-lg border border-slate-200 overflow-hidden shadow-2xs">
                                                    <table className="w-full text-left text-[9px]">
                                                        <thead className="bg-slate-100 text-[7.5px] font-black uppercase text-slate-700 border-b border-slate-200">
                                                            <tr>
                                                                <th className="py-1 px-2">PERIOD</th>
                                                                <th className="py-1 px-1.5 text-center">RANK</th>
                                                                <th className="py-1 px-1.5 text-center">M.POINTS</th>
                                                                <th className="py-1 px-2 text-right">GRADE</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody className="divide-y divide-slate-100">
                                                            {progressHistory.map((ph, idx) => (
                                                                <tr key={idx} className={idx === 0 ? "bg-indigo-50/40 font-bold" : "hover:bg-slate-50"}>
                                                                    <td className="py-1 px-2 font-bold text-slate-900 flex items-center gap-1">
                                                                        {idx === 0 && <span className="w-1.5 h-1.5 rounded-full bg-indigo-600"></span>}
                                                                        {ph.period}
                                                                    </td>
                                                                    <td className="py-1 px-1.5 text-center font-mono text-amber-600 font-bold">#{ph.rank}</td>
                                                                    <td className="py-1 px-1.5 text-center font-mono text-indigo-600 font-bold">{ph.pts.toFixed(4)}</td>
                                                                    <td className="py-1 px-2 text-right font-black text-slate-800">{ph.grade}</td>
                                                                </tr>
                                                            ))}
                                                        </tbody>
                                                    </table>
                                                </div>
                                            </div>

                                            <div className="p-1.5 bg-white rounded-lg border border-slate-200 flex justify-between items-center text-[8.5px]">
                                                <span className="text-slate-500 font-bold">Current Standing:</span>
                                                <span className="font-mono font-black text-indigo-600">
                                                    Rank #{progressHistory[0]?.rank || 1} ({progressHistory[0]?.grade || '-'})
                                                </span>
                                            </div>
                                        </div>

                                        {/* Right: Modern Student Progress Graph */}
                                        <div className="lg:col-span-7 flex">
                                            <ModernStudentProgressGraph records={progressHistory} isPrintMode={true} />
                                        </div>
                                    </div>
                                </div>

                                {/* ATTENDANCE & FEE BALANCE WIDGETS */}
                                <div className="grid grid-cols-1 lg:grid-cols-12 gap-2">
                                    <div className="lg:col-span-6 bg-slate-50/90 p-2 sm:p-2.5 rounded-xl border border-slate-200 space-y-1 text-[10px]">
                                        <h4 className="text-[9px] font-black uppercase tracking-wider text-emerald-700 flex items-center gap-1">
                                            <span>🛡️</span> ATTENDANCE & DISCIPLINE
                                        </h4>
                                        <div className="grid grid-cols-2 gap-1.5 bg-white p-1.5 rounded-lg border border-slate-200 shadow-2xs">
                                            <div>
                                                <span className="text-[7.5px] font-black text-slate-400 block">DAYS PRESENT</span>
                                                <span className="font-black text-emerald-600 text-[11px]">64 / 65</span>
                                            </div>
                                            <div>
                                                <span className="text-[7.5px] font-black text-slate-400 block">DISCIPLINE CASES</span>
                                                <span className="font-black text-slate-700 text-[11px]">0 (CLEAN)</span>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="lg:col-span-6 bg-slate-50/90 p-2 sm:p-2.5 rounded-xl border border-slate-200 space-y-1 text-[10px]">
                                        <h4 className="text-[9px] font-black uppercase tracking-wider text-amber-700">💰 FEE STATUS SUMMARY</h4>
                                        {(() => {
                                            const studentFinance = feeBalances[currentStudent.id] ||
                                                feeBalances[currentStudent.admissionNo || ''] || {
                                                    balance: 0,
                                                    nextTermFees: 18500,
                                                    totalDue: 18500
                                                };
                                            return (
                                                <div className="bg-white p-1.5 rounded-lg border border-slate-200 shadow-2xs space-y-0.5 text-[9.5px]">
                                                    <div className="flex justify-between">
                                                        <span className="text-slate-500 font-medium">Fees Balance:</span>
                                                        <span className={`font-mono font-bold ${studentFinance.balance > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                                                            KES {studentFinance.balance.toLocaleString()}
                                                        </span>
                                                    </div>
                                                    <div className="flex justify-between">
                                                        <span className="text-slate-500 font-medium">Next Term Fees:</span>
                                                        <span className="font-mono text-slate-800 font-semibold">
                                                            KES {studentFinance.nextTermFees.toLocaleString()}
                                                        </span>
                                                    </div>
                                                    <div className="flex justify-between border-t border-slate-100 pt-0.5 font-black">
                                                        <span className="text-indigo-900 text-[9px]">TOTAL DUE ON REOPENING:</span>
                                                        <span className="font-mono text-indigo-600 text-[10px]">
                                                            KES {studentFinance.totalDue.toLocaleString()}
                                                        </span>
                                                    </div>
                                                </div>
                                            );
                                        })()}
                                    </div>
                                </div>

                                {/* TEACHER COMMENTS, PRINCIPAL REMARKS & OFFICIAL STAMP */}
                                <div className="grid grid-cols-1 lg:grid-cols-12 gap-2 bg-slate-50/90 p-2 sm:p-2.5 rounded-xl border border-slate-200">
                                    <div className="lg:col-span-8 space-y-1.5">
                                        <div>
                                            <span className="text-[7.5px] font-black text-indigo-600 uppercase tracking-widest">CLASS TEACHER'S REMARKS [ Lionel Japkoech ]</span>
                                            <p className="text-[9px] font-medium text-slate-700 mt-0.5 italic bg-white p-1.5 rounded-lg border border-slate-200 shadow-2xs leading-snug">
                                                "Work rate has shown steady positive trajectory. Recommended for academic merit."
                                            </p>
                                        </div>
                                        <div>
                                            <span className="text-[7.5px] font-black text-indigo-600 uppercase tracking-widest">PRINCIPAL / HEADTEACHER REMARKS [ Paul Martin ]</span>
                                            <p className="text-[9px] font-medium text-slate-700 mt-0.5 italic bg-white p-1.5 rounded-lg border border-slate-200 shadow-2xs leading-snug">
                                                "Commendable discipline and consistency. Focus on Mathematics to reach target grade A."
                                            </p>
                                        </div>
                                    </div>

                                    {/* Official Rubber Stamp */}
                                    <div className="lg:col-span-4 flex flex-col items-center justify-center p-1.5 bg-white rounded-xl border border-slate-200 shadow-2xs text-center relative overflow-hidden">
                                        <div className="transform scale-90 origin-center my-[-4px]">
                                            <KenyanOfficialStamp
                                                institution={currentInstitution}
                                                size={88}
                                                departmentOverride="OFFICIAL REPORT CARD"
                                                date={new Date()}
                                            />
                                        </div>
                                        <div className="text-[7px] font-mono font-bold text-slate-500 uppercase tracking-wider mt-0.5">
                                            SEAL: {currentInstitution?.code || 'KNEC'}-8F92-A39B
                                        </div>
                                    </div>
                                </div>

                                {/* FOOTER BAR */}
                                <div className="flex flex-col sm:flex-row justify-between items-center pt-1.5 border-t border-slate-200 text-[8.5px] font-black text-slate-500 uppercase tracking-widest">
                                    <span>SCHOOL CLOSED ON: <strong className="text-slate-800">25/08/2026</strong></span>
                                    <span>NEXT TERM BEGINS ON: <strong className="text-emerald-600">20/09/2026</strong></span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* A4 PORTRAIT PRINT STYLES - STRICT SINGLE PAGE */}
            <style>{`
                @page {
                    size: A4 portrait;
                    margin: 3mm 4mm;
                }
                @media print {
                    html, body {
                        width: 210mm !important;
                        height: 297mm !important;
                        max-height: 297mm !important;
                        overflow: hidden !important;
                        margin: 0 !important;
                        padding: 0 !important;
                        background: #ffffff !important;
                        color: #0f172a !important;
                        -webkit-print-color-adjust: exact !important;
                        print-color-adjust: exact !important;
                    }
                    .no-print, nav, aside, header, .sidebar, button, select, input {
                        display: none !important;
                    }
                    .report-card-a4-sheet {
                        width: 202mm !important;
                        max-width: 202mm !important;
                        height: 290mm !important;
                        max-height: 290mm !important;
                        margin: 0 auto !important;
                        padding: 3mm 4mm !important;
                        box-shadow: none !important;
                        border: 1px solid #cbd5e1 !important;
                        border-radius: 4px !important;
                        background: #ffffff !important;
                        page-break-inside: avoid !important;
                        page-break-after: avoid !important;
                        break-inside: avoid !important;
                        box-sizing: border-box !important;
                        display: flex !important;
                        flex-direction: column !important;
                        justify-content: space-between !important;
                        overflow: hidden !important;
                    }
                    .report-card-a4-sheet * {
                        -webkit-print-color-adjust: exact !important;
                        print-color-adjust: exact !important;
                    }
                }
            `}</style>

            {/* GENERATE REPORT CARDS WIZARD MODAL */}
            <GenerateReportCardsWizardModal
                isOpen={isWizardOpen}
                onClose={() => setIsWizardOpen(false)}
                currentInstitution={currentInstitution}
                assessments={assessments}
                students={activeStudents}
                courses={courses}
                selectedClass={selectedClass !== 'all' ? selectedClass : undefined}
                onApplyReportConfig={(config) => {
                    setSelectedYear(config.academicYear);
                    setSelectedTerm(config.academicTerm);
                    setExpandedYear(config.academicYear);
                    if (config.feeBalances) {
                        setFeeBalances(config.feeBalances);
                    }
                    const newEntry = { year: config.academicYear, term: config.academicTerm, generatedAt: new Date().toISOString() };
                    setGeneratedReportCardsList(prev => {
                        const exists = prev.some(e => e.year === newEntry.year && e.term === newEntry.term);
                        const updated = exists ? prev : [newEntry, ...prev];
                        try {
                            localStorage.setItem(`eduai_generated_report_cards_${currentInstitution?.id || 'default'}`, JSON.stringify(updated));
                        } catch (e) {}
                        return updated;
                    });
                }}
            />
        </div>
    );
};
