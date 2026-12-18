import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { buildTransportShortCode } from '../utils/transportPortalUtils';
import { BuySMSModal } from './BuySMSModal';
import { PlusIcon } from './icons/PlusIcon';
import { StaffParentInbox } from './StaffParentInbox';
import { ParentPortalAdoptionMonitor } from './ParentPortalAdoptionMonitor';

import type { User, Department, Course, Institution, MpesaConfig, SmsConfig, SmsLog, SmsOutbox, MpesaTransaction, WhatsAppLog } from '../types';
import { RETAIL_SUBTYPES } from '../constants';
import { apiService } from '../services/apiService';
import { whatsappService, WhatsAppStatusResponse } from '../services/whatsappService';
import { supabase } from '../lib/supabase';
import {
    resolveRealStudentClass,
    resolveRealStudentStream,
    normalizeClassName,
    normalizeStreamName,
    naturalClassSort,
    extractClassAndStream
} from '../utils/academicUtils';

interface CommunicationsManagerProps {
    users: User[];
    departments: Department[];
    courses: Course[];
    institutions?: Institution[]; // Optional for super admin view
    onSendSms: (recipient: string | string[], message: string, config?: SmsConfig, units?: number, institutionId?: string) => Promise<{ success: boolean; message: string }>;
    currentUser?: User;
    smsBalance?: number;
    onSmsBalanceChange?: (newBalance: number) => void;
    currentInstitution?: Institution | null;
    mpesaConfig?: MpesaConfig;
    smsConfig?: SmsConfig;
    onRefreshData?: () => void;
    moduleContext?: 'school' | 'carwash' | 'property' | 'agrovet' | 'retail' | 'cooperative' | 'church' | 'auto_marketplace';
    companyDetails?: any;
    transactions?: MpesaTransaction[];
    studentEnrollments?: any[];
    students?: User[];
}

const calculateSmsParts = (msg: string) => {
    // Simple regex to detect any character outside the standard GSM 7-bit alphabet basic and extended set.
    // This is a simplified check; a full GSM character set check is more complex.
    const isUnicode = /[^\u0000-\u007F\u0080-\u00FF€]/.test(msg);

    const charCount = msg.length;
    if (charCount === 0) {
        return { count: 0, characters: 0, limit: isUnicode ? 70 : 160, isUnicode };
    }

    if (isUnicode) {
        if (charCount <= 70) {
            return { count: 1, characters: charCount, limit: 70, isUnicode };
        }
        // Multi-part Unicode SMS messages are concatenated using 67 characters per part.
        return { count: Math.ceil(charCount / 67), characters: charCount, limit: 67, isUnicode };
    } else {
        if (charCount <= 160) {
            return { count: 1, characters: charCount, limit: 160, isUnicode };
        }
        // Multi-part GSM messages are concatenated using 153 characters per part.
        return { count: Math.ceil(charCount / 153), characters: charCount, limit: 153, isUnicode };
    }
};


export const CommunicationsManager: React.FC<CommunicationsManagerProps> = ({ 
    users, 
    departments, 
    courses, 
    institutions, 
    onSendSms, 
    currentUser, 
    smsBalance: smsBalanceProp, 
    onSmsBalanceChange,
    currentInstitution, 
    mpesaConfig, 
    smsConfig, 
    onRefreshData, 
    moduleContext = 'school', 
    companyDetails, 
    transactions,
    studentEnrollments,
    students
}) => {
    const [localSmsBalance, setLocalSmsBalance] = React.useState<number | undefined>(smsBalanceProp);
    // Keep local balance in sync whenever the prop changes
    React.useEffect(() => { setLocalSmsBalance(smsBalanceProp); }, [smsBalanceProp]);
    const smsBalance = localSmsBalance ?? smsBalanceProp;
    const isFinancialSacco = useMemo(() => {
        const type = String(currentInstitution?.institutionType || '').toLowerCase();
        const subType = String(currentInstitution?.businessSubType || '').toLowerCase();
        const cat = String((currentInstitution as any)?.category || '').toLowerCase();
        if (type === 'logistics' || subType.includes('transport') || subType.includes('matatu')) return false;
        return type === 'sacco' || type === 'financial / sacco' || subType === 'sacco' || subType === 'financial sacco' || subType === 'savings & credit' || cat === 'sacco';
    }, [currentInstitution]);
    const isRetailAgency = useMemo(() => {
        if (isFinancialSacco || ['Church', 'SACCO', 'Cooperative'].includes(currentInstitution?.institutionType || '')) return false;
        if (moduleContext === 'auto_marketplace') return true;
        const subType = currentInstitution?.businessSubType || '';
        const type = currentInstitution?.institutionType || '';
        return RETAIL_SUBTYPES.includes(subType) || RETAIL_SUBTYPES.includes(type);
    }, [currentInstitution, moduleContext, isFinancialSacco]);
    const isChurch = useMemo(() => currentInstitution?.institutionType === 'Church', [currentInstitution]);
    const [isBuySMSModalOpen, setIsBuySMSModalOpen] = useState(false);
    const [selectedTransactionForReceipt, setSelectedTransactionForReceipt] = useState<MpesaTransaction | null>(null);
    const [recipientTarget, setRecipientTarget] = useState('individual'); // individual, all_staff, all_students, grade, department, course, institution
    const [selectedId, setSelectedId] = useState(''); // Holds user ID, dept ID, course ID, or institution ID
    const [selectedGrades, setSelectedGrades] = useState<string[]>([]);
    const [selectedStream, setSelectedStream] = useState<string>('all');
    const [phoneTarget, setPhoneTarget] = useState<'parents_and_students' | 'parents_only' | 'students_only'>('parents_and_students');
    const [isRecipientPreviewOpen, setIsRecipientPreviewOpen] = useState(false);
    const [selectedInstitutionRoleFilter, setSelectedInstitutionRoleFilter] = useState<'all' | 'admins'>('all');
    const [message, setMessage] = useState('');
    const [status, setStatus] = useState<{ type: 'idle' | 'sending' | 'success' | 'error', message: string }>({ type: 'idle', message: '' });
    const [searchTerm, setSearchTerm] = useState('');
    const [activeTab, setActiveTab] = useState<'compose' | 'history' | 'outbox' | 'transactions' | 'parent_inbox' | 'parent_adoption'>(() => {
        try {
            if (sessionStorage.getItem('eduai_open_parent_inbox') === '1' || window.location.hash.includes('/communications#')) {
                sessionStorage.removeItem('eduai_open_parent_inbox');
                return 'parent_inbox';
            }
        } catch {}
        return 'compose';
    });
    useEffect(() => {
        const handleOpenInbox = () => {
            try { sessionStorage.removeItem('eduai_open_parent_inbox'); } catch {}
            setActiveTab('parent_inbox');
        };
        window.addEventListener('eduai_open_parent_inbox', handleOpenInbox);
        return () => window.removeEventListener('eduai_open_parent_inbox', handleOpenInbox);
    }, []);
    const [parentInboxCount, setParentInboxCount] = useState<number>(0);
    const [smsLogs, setSmsLogs] = useState<SmsLog[]>([]);
    const [smsOutbox, setSmsOutbox] = useState<SmsOutbox[]>([]);
    const [isLoadingLogs, setIsLoadingLogs] = useState(false);
    const [isLoadingOutbox, setIsLoadingOutbox] = useState(false);
    const [importedPhoneContacts, setImportedPhoneContacts] = useState<any[]>([]);

    // Multi-Channel WhatsApp states
    const [channel, setChannel] = useState<'sms' | 'whatsapp' | 'both'>('sms');
    const [waMediaUrl, setWaMediaUrl] = useState('');
    const [waFileName, setWaFileName] = useState('');
    const [waStatus, setWaStatus] = useState<WhatsAppStatusResponse | null>(null);
    const [whatsappLogs, setWhatsappLogs] = useState<WhatsAppLog[]>([]);
    const [historyFilter, setHistoryFilter] = useState<'all' | 'sms' | 'whatsapp'>('all');
    const messageTextareaRef = useRef<HTMLTextAreaElement>(null);
    const [showCustomLinkInput, setShowCustomLinkInput] = useState(false);
    const [customLinkUrl, setCustomLinkUrl] = useState('');

    const transportPortalUrl = useMemo(() => {
        if (typeof window === 'undefined' || !currentInstitution) return '';
        const code = buildTransportShortCode(currentInstitution);
        return `${window.location.origin}/t/${code}`;
    }, [currentInstitution]);

    const portalHomeUrl = useMemo(() => {
        if (typeof window === 'undefined') return '';
        return `${window.location.origin}/`;
    }, []);

    const insertAtCursor = useCallback((snippet: string) => {
        const el = messageTextareaRef.current;
        if (!el) {
            setMessage(prev => (prev ? `${prev} ${snippet}` : snippet));
            return;
        }
        const start = el.selectionStart ?? message.length;
        const end = el.selectionEnd ?? message.length;
        const before = message.slice(0, start);
        const after = message.slice(end);
        const padLeft = before.length > 0 && !/\s$/.test(before) ? ' ' : '';
        const padRight = after.length > 0 && !/^\s/.test(after) ? ' ' : '';
        const nextMsg = `${before}${padLeft}${snippet}${padRight}${after}`;
        setMessage(nextMsg);
        setTimeout(() => {
            el.focus();
            const pos = before.length + padLeft.length + snippet.length;
            el.setSelectionRange(pos, pos);
        }, 0);
    }, [message]);

    const resolveMessageForRecipient = useCallback((template: string, recipient: any): string => {
        if (!template) return '';
        const recName = String(recipient?.name || recipient?.fullName || recipient?.studentName || 'Parent/Student').trim();
        const recAdm = String(
            recipient?.admissionNumber ||
            recipient?.admission_number ||
            recipient?.admNo ||
            recipient?.metadata?.admissionNumber ||
            recipient?.metadata?.admNo ||
            ''
        ).trim();
        const recGrade = String(
            recipient?.gradeLevel ||
            recipient?.grade_level ||
            recipient?.studentClass ||
            recipient?.className ||
            recipient?.metadata?.gradeLevel ||
            ''
        ).trim();
        const recStream = String(
            recipient?.stream ||
            recipient?.streamName ||
            recipient?.metadata?.stream ||
            ''
        ).trim();
        const recParent = String(
            recipient?.parentName ||
            recipient?.metadata?.parentName ||
            recipient?.metadata?.guardianName ||
            'Parent'
        ).trim();
        const recPhone = String(recipient?.phoneNumber || recipient?.phone_number || '').trim();
        const recSchool = String(currentInstitution?.name || 'School').trim();

        return template
            .replace(/\{name\}/gi, recName)
            .replace(/\{(adm|adm_no|admission_number)\}/gi, recAdm || '—')
            .replace(/\{(grade|class)\}/gi, recGrade || '—')
            .replace(/\{stream\}/gi, recStream || '—')
            .replace(/\{parent_name\}/gi, recParent)
            .replace(/\{phone\}/gi, recPhone)
            .replace(/\{school\}/gi, recSchool);
    }, [currentInstitution?.name]);

    const hasMergeTags = useMemo(
        () => /\{(name|adm|adm_no|admission_number|grade|class|stream|parent_name|phone|school)\}/i.test(message),
        [message]
    );

    const handleImportFromDeviceContacts = async () => {
        if ('contacts' in navigator && 'select' in (navigator as any).contacts) {
            try {
                const props = ['name', 'tel'];
                const opts = { multiple: true };
                const selected = await (navigator as any).contacts.select(props, opts);
                if (selected && selected.length > 0) {
                    const parsed = selected.map((c: any, i: number) => ({
                        id: `phone_contact_${Date.now()}_${i}`,
                        name: c.name?.[0] || `Phone Contact ${i + 1}`,
                        phoneNumber: c.tel?.[0]?.replace(/\s+/g, '') || '',
                        role: 'imported_contact'
                    })).filter((c: any) => c.phoneNumber.length >= 7);

                    setImportedPhoneContacts(parsed);
                    setStatus({ type: 'success', message: `Imported ${parsed.length} contacts directly from phone address book!` });
                }
            } catch (err: any) {
                console.warn('Contact picker cancelled or unhandled:', err);
            }
        } else {
            const raw = prompt('Enter or paste phone numbers separated by commas or new lines (e.g. 0712345678, 0722987654):');
            if (raw) {
                const numbers = raw.split(/[\n,;]+/).map(n => n.trim()).filter(n => n.length >= 7);
                const parsed = numbers.map((n, i) => ({
                    id: `p_contact_${Date.now()}_${i}`,
                    name: `Contact (${n})`,
                    phoneNumber: n,
                    role: 'imported_contact'
                }));
                setImportedPhoneContacts(parsed);
                setStatus({ type: 'success', message: `Loaded ${parsed.length} phone numbers!` });
            }
        }
    };

    const handleImportFromCsvFile = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            const content = event.target?.result as string;
            if (!content) return;

            const lines = content.split(/\r?\n/);
            const contacts: any[] = [];

            lines.forEach((line, idx) => {
                const parts = line.split(/[,;\t]+/);
                if (parts.length > 0) {
                    const phone = parts.find(p => p.replace(/\D/g, '').length >= 7)?.trim() || parts[0]?.trim();
                    const name = parts.find(p => p !== phone && p.length > 1)?.trim() || `File Contact ${idx + 1}`;

                    if (phone && phone.replace(/\D/g, '').length >= 7) {
                        contacts.push({
                            id: `csv_contact_${Date.now()}_${idx}`,
                            name,
                            phoneNumber: phone.replace(/\s+/g, ''),
                            role: 'imported_contact'
                        });
                    }
                }
            });

            setImportedPhoneContacts(contacts);
            setStatus({ type: 'success', message: `Loaded ${contacts.length} contacts from file ${file.name}!` });
        };
        reader.readAsText(file);
    };

    const [smsInfo, setSmsInfo] = useState({ count: 0, characters: 0, limit: 160, isUnicode: false });

    const isSuperAdminView = !!institutions;
    const institutionMap = useMemo(() => institutions ? new Map(institutions.map(i => [i.id, i.name])) : null, [institutions]);

    useEffect(() => {
        setSmsInfo(calculateSmsParts(message));
    }, [message]);

    const fetchLogs = async () => {
        if (!currentInstitution) return;
        setIsLoadingLogs(true);
        try {
            const logs = await apiService.fetchSmsLogs(currentInstitution.id);
            // Sort by date descending
            setSmsLogs(logs.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
        } catch (err) {
            console.error('Failed to fetch SMS logs:', err);
        } finally {
            setIsLoadingLogs(false);
        }
    };

    const fetchOutbox = async () => {
        if (!currentInstitution) return;
        setIsLoadingOutbox(true);
        try {
            const outbox = await apiService.fetchSmsOutbox(currentInstitution.id);
            setSmsOutbox(outbox);
        } catch (err) {
            console.error('Failed to fetch SMS outbox:', err);
        } finally {
            setIsLoadingOutbox(false);
        }
    };

    const fetchWhatsAppLogs = async () => {
        if (!currentInstitution || !supabase) return;
        try {
            const { data } = await supabase
                .from('whatsapp_logs')
                .select('*')
                .eq('institution_id', currentInstitution.id)
                .order('created_at', { ascending: false })
                .limit(100);
            if (data) {
                setWhatsappLogs(data as WhatsAppLog[]);
            }
        } catch (e) {
            console.warn('Failed to fetch WhatsApp logs:', e);
        }
    };

    useEffect(() => {
        if (currentInstitution?.id) {
            whatsappService.getStatus(currentInstitution.id).then(res => {
                setWaStatus(res);
            }).catch(() => {});
        }
    }, [currentInstitution?.id]);

    useEffect(() => {
        if (activeTab === 'history') {
            fetchLogs();
            fetchWhatsAppLogs();
        } else if (activeTab === 'outbox') {
            fetchOutbox();
        }
    }, [activeTab, currentInstitution]);

    const allStudentsList = useMemo(() => {
        const list: User[] = [];
        const seenIds = new Set<string>();

        // 1. Prioritize explicit students prop if passed
        if (students && Array.isArray(students)) {
            students.forEach(s => {
                if (s && s.id && !seenIds.has(s.id)) {
                    seenIds.add(s.id);
                    list.push(s);
                }
            });
        }

        // 2. Scan users prop for students
        (users || []).forEach(u => {
            if (u && u.id && !seenIds.has(u.id)) {
                const r = String(u.role || '').toLowerCase();
                const isStudent = r === 'student' || r === 'member' || r === 'church_member' || 
                    (!['admin', 'staff', 'teacher', 'hod', 'dos', 'principal', 'head_teacher', 'accountant', 'finance_officer', 'bursar', 'driver', 'cook', 'security', 'cleaner', 'support_staff'].includes(r) && (u.studentClass || u.className || u.admissionNumber || (u as any).admission_number));
                if (isStudent) {
                    seenIds.add(u.id);
                    list.push(u);
                }
            }
        });

        return list;
    }, [students, users]);

    const getStudentGrade = useCallback((s: any): string => {
        if (!s) return '';
        const res = resolveRealStudentClass(s, studentEnrollments || [], courses || [], '');
        if (res && res !== 'Unclassified' && res !== '—') return res;

        const direct = s.studentClass || s.className || s.class_name || s.gradeLevel || s.grade_level || s.grade || s.form;
        if (direct) {
            const parsed = extractClassAndStream(direct);
            if (parsed.className && parsed.className !== 'Unclassified' && parsed.className !== '—') {
                return parsed.className;
            }
        }

        const meta = s.metadata?.className || s.metadata?.studentClass || s.metadata?.gradeLevel || s.metadata?.grade || s.metadata?.form;
        if (meta) {
            const parsed = extractClassAndStream(meta);
            if (parsed.className && parsed.className !== 'Unclassified' && parsed.className !== '—') {
                return parsed.className;
            }
        }

        return '';
    }, [studentEnrollments, courses]);

    const distinctGradeOptions = useMemo(() => {
        const gradeMap = new Map<string, { grade: string; studentCount: number; streams: Set<string> }>();

        // 1. Scan students list
        allStudentsList.forEach(s => {
            const rawG = getStudentGrade(s);
            if (rawG && rawG !== 'Unclassified' && rawG !== '—') {
                const norm = normalizeClassName(rawG);
                if (norm && norm !== 'Unclassified') {
                    if (!gradeMap.has(norm)) {
                        gradeMap.set(norm, { grade: norm, studentCount: 0, streams: new Set() });
                    }
                    const item = gradeMap.get(norm)!;
                    item.studentCount++;
                    const st = resolveRealStudentStream(s, studentEnrollments || [], courses || []);
                    if (st && st !== '—' && st.trim()) item.streams.add(st.trim());
                }
            }
        });

        // 2. Scan enrollments
        (studentEnrollments || []).forEach(e => {
            const c = e.className || e.class_name || e.gradeLevel || e.grade_level || e.grade || e.metadata?.className || e.metadata?.gradeLevel;
            if (c) {
                const norm = normalizeClassName(c);
                if (norm && norm !== 'Unclassified' && norm !== '—' && !gradeMap.has(norm)) {
                    gradeMap.set(norm, { grade: norm, studentCount: 0, streams: new Set() });
                }
            }
        });

        // 3. Scan courses
        (courses || []).forEach(co => {
            const c = co.name || (co as any).title || co.code;
            const parsed = extractClassAndStream(c);
            if (parsed.className) {
                const norm = normalizeClassName(parsed.className);
                if (norm && norm !== 'Unclassified' && norm !== '—' && !gradeMap.has(norm)) {
                    gradeMap.set(norm, { grade: norm, studentCount: 0, streams: new Set() });
                }
            }
        });

        const sortedKeys = naturalClassSort(Array.from(gradeMap.keys()));
        return sortedKeys.map((k: string) => gradeMap.get(k)!).filter(Boolean);
    }, [allStudentsList, getStudentGrade, studentEnrollments, courses]);

    const availableStreamsForSelectedGrades = useMemo(() => {
        const streamSet = new Set<string>();
        const targetGrades = selectedGrades.length > 0
            ? new Set(selectedGrades.map(g => normalizeClassName(g).toLowerCase()))
            : null;

        distinctGradeOptions.forEach((opt: any) => {
            if (!targetGrades || targetGrades.has(normalizeClassName(opt.grade).toLowerCase())) {
                opt.streams.forEach((st: string) => streamSet.add(st));
            }
        });

        allStudentsList.forEach(s => {
            const sg = getStudentGrade(s);
            if (sg) {
                const normG = normalizeClassName(sg).toLowerCase();
                if (!targetGrades || targetGrades.has(normG)) {
                    const st = resolveRealStudentStream(s, studentEnrollments || [], courses || []);
                    if (st && st !== '—' && st.trim()) streamSet.add(st.trim());
                }
            }
        });

        return Array.from(streamSet).sort();
    }, [distinctGradeOptions, selectedGrades, allStudentsList, getStudentGrade, studentEnrollments, courses]);

    const resolveUserPhone = useCallback((u: any): string => {
        if (!u) return '';
        const isStudent = u.role === 'student' || u.role === 'member' || u.role === 'church_member';

        if (phoneTarget === 'parents_only') {
            return u.parentPhone || u.parent_phone || u.guardianPhone || u.metadata?.parentPhone || u.metadata?.guardianPhone || (isStudent ? '' : (u.phoneNumber || u.phone || ''));
        }
        if (phoneTarget === 'students_only') {
            return u.phoneNumber || u.phone || '';
        }

        // Default: parents_and_students (parents prioritized for students, fallback to personal)
        if (isStudent) {
            return u.parentPhone || u.parent_phone || u.guardianPhone || u.parentPhone2 || u.guardianPhone2 || 
                   u.metadata?.parentPhone || u.metadata?.guardianPhone || u.phoneNumber || u.phone || '';
        }
        return u.phoneNumber || u.phone || '';
    }, [phoneTarget]);

    const filteredUsersForIndividualSelection = useMemo(() => {
        if (!searchTerm) return [];
        let availableUsers = users;
        if (!isSuperAdminView && currentInstitution) {
            availableUsers = availableUsers.filter(u => u.institutionId === currentInstitution.id);
        }

        // Include students if provided
        const combined = new Map<string, any>();
        availableUsers.forEach(u => combined.set(u.id, u));
        allStudentsList.forEach(s => {
            if (!combined.has(s.id)) combined.set(s.id, s);
        });
        const pool = Array.from(combined.values());

        // Filter for HOD
        if (currentUser && (currentUser.role === 'hod' || currentUser.role === 'dos') && currentUser.departmentId) {
            return pool.filter(u => u.departmentId === currentUser.departmentId || (u.role === 'student' && courses.some(c => c.id === u.courseId && c.departmentId === currentUser.departmentId)));
        }

        const lowerSearch = searchTerm.toLowerCase();
        return pool.filter(u => {
            const name = (u.name || '').toLowerCase();
            const staffId = (u.staffId || '').toLowerCase();
            const adm = String(u.admissionNumber || u.admission_number || u.admNo || u.metadata?.admissionNumber || '').toLowerCase();
            const grade = getStudentGrade(u).toLowerCase();
            return name.includes(lowerSearch) || staffId.includes(lowerSearch) || adm.includes(lowerSearch) || grade.includes(lowerSearch);
        }).slice(0, 100);
    }, [users, allStudentsList, searchTerm, currentUser, courses, isSuperAdminView, currentInstitution, getStudentGrade]);

    const smsTransactions = useMemo(() => {
        if (!transactions) return [];
        return transactions.filter(t => {
            const desc = (t.description || '').toLowerCase();
            const type = t.metadata?.type || (t as any).type;
            const provider = t.provider;
            return type === 'sms' || type === 'sms_topup' || desc.includes('sms');
        }).sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    }, [transactions]);

    const departmentOptions = useMemo(() => {
        if (isSuperAdminView && institutionMap) {
            return departments.map(d => ({
                id: d.id,
                name: `${institutionMap.get(d.institutionId) || 'Unknown Inst.'} - ${d.name}`
            }));
        }

        // Filter for HOD
        if (currentUser && (currentUser.role === 'hod' || currentUser.role === 'dos') && currentUser.departmentId) {
            return departments.filter(d => d.id === currentUser.departmentId).map(d => ({ id: d.id, name: d.name }));
        }

        return departments.map(d => ({ id: d.id, name: d.name }));
    }, [departments, isSuperAdminView, institutionMap, currentUser]);

    const courseOptions = useMemo(() => {
        if (isSuperAdminView && institutionMap) {
            const departmentMap = new Map(departments.map(d => [d.id, d.institutionId]));
            return courses.map(c => ({
                id: c.id,
                name: `${institutionMap.get(departmentMap.get(c.departmentId) || '') || '...'} - ${c.name}`
            }));
        }

        // Filter for HOD
        if (currentUser && (currentUser.role === 'hod' || currentUser.role === 'dos') && currentUser.departmentId) {
            return courses.filter(c => c.departmentId === currentUser.departmentId).map(c => ({ id: c.id, name: c.name }));
        }

        return courses.map(c => ({ id: c.id, name: c.name }));
    }, [courses, departments, isSuperAdminView, institutionMap, currentUser]);

    const leadModelOptions = useMemo(() => {
        const models = new Set<string>();
        let availableUsers = users;
        if (!isSuperAdminView && currentInstitution) {
            availableUsers = availableUsers.filter(u => u.institutionId === currentInstitution.id);
        }
        availableUsers.filter(u => u.role === 'lead' && u.metadata?.enquiredModels).forEach(u => {
            u.metadata.enquiredModels.forEach((m: string) => models.add(m));
        });
        return Array.from(models).sort();
    }, [users, isSuperAdminView, currentInstitution]);

    const [leadModelFilter, setLeadModelFilter] = useState('all');

    const recipientList = useMemo(() => {
        let baseUsers = users;
        if (!isSuperAdminView && currentInstitution) {
            baseUsers = baseUsers.filter(u => u.institutionId === currentInstitution.id);
        }

        // Apply base filter for HOD
        if (currentUser && (currentUser.role === 'hod' || currentUser.role === 'dos') && currentUser.departmentId) {
            // HODs can message: staff in dept, students in dept courses
            const allowedCourseIds = new Set(courses.filter(c => c.departmentId === currentUser.departmentId).map(c => c.id));
            baseUsers = baseUsers.filter(u =>
                u.departmentId === currentUser.departmentId ||
                (u.role === 'student' && u.courseId && allowedCourseIds.has(u.courseId))
            );
        }

        switch (recipientTarget) {
            case 'individual': {
                const user = baseUsers.find(u => u.id === selectedId);
                return user ? [user] : [];
            }
            case 'all_staff':
                if (isFinancialSacco) {
                    return baseUsers.filter(u => !['member', 'student', 'customer', 'lead'].includes(String(u.role || '').toLowerCase()));
                }
                return (moduleContext === 'school' || isChurch) ? baseUsers.filter(u => u.role !== 'student' && u.role !== 'member' && u.role !== 'church_member') : baseUsers.filter(u => String(u.role) !== 'customer' && String(u.role) !== 'lead');
            case 'all_students': {
                if (isFinancialSacco) {
                    const explicitMembers = baseUsers.filter(u => ['member', 'student', 'customer'].includes(String(u.role || '').toLowerCase()));
                    return explicitMembers.length > 0 ? explicitMembers : baseUsers;
                }
                const map = new Map<string, User>();
                baseUsers.filter(u => u.role === 'student' || u.role === 'member' || u.role === 'church_member').forEach(u => map.set(u.id, u));
                allStudentsList.forEach(s => map.set(s.id, s));
                return Array.from(map.values());
            }
            case 'grade': {
                if (selectedGrades.length === 0 && !selectedId) return [];

                const targetGrades = selectedGrades.length > 0
                    ? new Set(selectedGrades.map(g => normalizeClassName(g).toLowerCase()))
                    : new Set([normalizeClassName(selectedId).toLowerCase()]);

                const isAllSelected = targetGrades.has('all') || targetGrades.has('all grades');

                return allStudentsList.filter(s => {
                    const studentGrade = getStudentGrade(s);
                    if (!studentGrade) return false;
                    const normG = normalizeClassName(studentGrade).toLowerCase();
                    if (!isAllSelected && !targetGrades.has(normG)) return false;

                    // Stream filter
                    if (selectedStream && selectedStream !== 'all') {
                        const sStream = resolveRealStudentStream(s, studentEnrollments || [], courses || []);
                        if (normalizeStreamName(sStream).toLowerCase() !== normalizeStreamName(selectedStream).toLowerCase()) {
                            return false;
                        }
                    }
                    return true;
                });
            }
            case 'all_customers':
                return baseUsers.filter(u => String(u.role) === 'customer' || (isChurch && u.role === 'visitor'));
            case 'department': {
                if (!selectedId) return [];
                // If HOD selects their dept, they get everyone in it
                // Even if they are admin, selecting a dept filters by that dept
                const staffInDept = baseUsers.filter(u => u.departmentId === selectedId && u.role !== 'student');
                // For students, find courses in that dept
                const coursesInDept = new Set(courses.filter(c => c.departmentId === selectedId).map(c => c.id));
                const studentsInDept = baseUsers.filter(u => u.role === 'student' && u.courseId && coursesInDept.has(u.courseId));

                const allInDept = new Map();
                staffInDept.forEach(u => allInDept.set(u.id, u));
                studentsInDept.forEach(u => allInDept.set(u.id, u));
                return Array.from(allInDept.values());
            }
            case 'course': {
                if (!selectedId) return [];
                return baseUsers.filter(u => u.courseId === selectedId);
            }
            case 'all_retail_agents':
                return isChurch ? [] : baseUsers.filter(u => u.role === 'retail_agent' || (u.role as string) === 'agent');
            case 'all_field_agents':
                return isChurch ? [] : baseUsers.filter(u => u.role === 'field_agent');
            case 'all_agents':
                return isChurch ? [] : baseUsers.filter(u => ['retail_agent', 'field_agent', 'agent'].includes(u.role as string));
            case 'all_leads': {
                let filtered = isChurch ? [] : baseUsers.filter(u => u.role === 'lead');
                if (leadModelFilter !== 'all') {
                    filtered = filtered.filter(u => u.metadata?.enquiredModels?.includes(leadModelFilter));
                }
                return filtered;
            }
            case 'institution': {
                if (!selectedId) return [];
                const usersInInstitution = baseUsers.filter(u => u.institutionId === selectedId);
                if (selectedInstitutionRoleFilter === 'admins') {
                    return usersInInstitution.filter(u => u.role === 'admin');
                }
                return usersInInstitution;
            }
            case 'all_tenants':
                return users.filter(u => String(u.role) === 'tenant');
            case 'all_landlords':
                return users.filter(u => String(u.role) === 'landlord');
            case 'all_farmers':
                return baseUsers.filter(u => u.role === 'farmer');
            case 'all_riders':
                return baseUsers.filter(u => u.role === 'rider');
            case 'all_coop_staff':
                return baseUsers.filter(u => ['coop_admin', 'coop_chairman', 'cooperative_manager', 'sacco_officer'].includes(u.role));
            case 'all_coop_members':
                return baseUsers;
            case 'phone_contacts':
            case 'csv_contacts':
                return importedPhoneContacts;
            default:
                return [];
        }
    }, [recipientTarget, selectedId, selectedGrades, selectedStream, allStudentsList, getStudentGrade, studentEnrollments, selectedInstitutionRoleFilter, users, courses, currentUser, leadModelFilter, isSuperAdminView, currentInstitution, moduleContext, isChurch]);

    const validRecipients = useMemo(() => {
        const unique = new Map<string, User>();
        recipientList.forEach(u => {
            const resolvedPhone = resolveUserPhone(u);
            if (resolvedPhone && resolvedPhone.trim() !== '') {
                // Deduplicate by ID if available, otherwise by Phone Number
                const key = u.id || resolvedPhone.trim();
                unique.set(key, {
                    ...u,
                    phoneNumber: resolvedPhone.trim()
                });
            }
        });
        return Array.from(unique.values());
    }, [recipientList, resolveUserPhone]);

    const handleSend = async () => {
        if (validRecipients.length === 0) {
            setStatus({ type: 'error', message: 'No recipients with valid phone numbers found for the selected group.' });
            return;
        }
        if (!message.trim()) {
            setStatus({ type: 'error', message: 'Message cannot be empty.' });
            return;
        }

        const totalUnitsRequired = validRecipients.length * smsInfo.count;

        // If sending via SMS or Multi-Channel, verify SMS balance
        if (channel === 'sms' || channel === 'both') {
            if ((smsBalance || 0) < totalUnitsRequired) {
                setStatus({
                    type: 'error',
                    message: `Insufficient SMS balance. This send requires ${totalUnitsRequired?.toLocaleString()} units, but you only have ${(smsBalance || 0)?.toLocaleString()}.`
                });
                setIsBuySMSModalOpen(true);
                return;
            }
        }

        const confirmMsg = channel === 'whatsapp'
            ? `Send WhatsApp message to ${validRecipients.length} recipient(s) via school gateway?`
            : channel === 'both'
            ? `Send Multi-Channel message (SMS + WhatsApp) to ${validRecipients.length} recipient(s)? This will use ${totalUnitsRequired} SMS units.`
            : `You are about to send ${smsInfo.count} page(s) of SMS to ${validRecipients.length} recipient(s) (${totalUnitsRequired} total units). Proceed?`;

        if (!window.confirm(confirmMsg)) {
            return;
        }

        setStatus({ type: 'sending', message: `Initializing dispatch to ${validRecipients.length} recipients...` });

        try {
            const phoneNumbers = validRecipients.map(u => u.phoneNumber).filter(Boolean) as string[];
            let smsSuccess = true;
            let waSuccess = true;

            // 1. Send SMS if selected
            if (channel === 'sms' || channel === 'both') {
                if (hasMergeTags) {
                    let anySmsSuccess = false;
                    let lastSmsError = '';
                    const batchSize = 10;
                    for (let i = 0; i < validRecipients.length; i += batchSize) {
                        const batch = validRecipients.slice(i, i + batchSize);
                        const batchRes = await Promise.all(
                            batch
                                .filter(u => Boolean(u.phoneNumber))
                                .map(u => {
                                    const personalized = resolveMessageForRecipient(message, u);
                                    const units = Math.max(1, Math.ceil(personalized.length / 160));
                                    return onSendSms(u.phoneNumber!, personalized, smsConfig, units, currentInstitution?.id);
                                })
                        );
                        batchRes.forEach(r => {
                            if (r?.success) anySmsSuccess = true;
                            else if (r?.message) lastSmsError = r.message;
                        });
                    }
                    smsSuccess = anySmsSuccess;
                    if (!smsSuccess) {
                        setStatus({ type: 'error', message: lastSmsError || 'Personalized SMS dispatch failed.' });
                    }
                } else {
                    const result = await onSendSms(phoneNumbers, message, smsConfig, smsInfo.count, currentInstitution?.id);
                    smsSuccess = result.success;
                    if (!result.success) {
                        setStatus({ type: 'error', message: result.message || 'SMS dispatch failed.' });
                    }
                }
            }

            // 2. Send WhatsApp if selected
            if (channel === 'whatsapp' || channel === 'both') {
                if (currentInstitution?.id) {
                    let waSuccessCount = 0;
                    for (const user of validRecipients) {
                        if (!user.phoneNumber) continue;
                        try {
                            const personalizedWa = resolveMessageForRecipient(message, user);
                            const res = await whatsappService.sendMessage({
                                institutionId: currentInstitution.id,
                                recipient: user.phoneNumber,
                                recipientName: user.name,
                                message: personalizedWa,
                                mediaUrl: waMediaUrl || undefined,
                                fileName: waFileName || undefined,
                                messageType: waMediaUrl ? 'document' : 'broadcast'
                            });
                            if (res.success) waSuccessCount++;
                        } catch (err) {
                            console.warn('WhatsApp individual dispatch error:', err);
                        }
                    }
                    waSuccess = waSuccessCount > 0;
                }
            }

            if (smsSuccess && waSuccess) {
                setStatus({
                    type: 'success',
                    message: `Successfully dispatched to ${validRecipients.length} recipients via ${channel === 'both' ? 'SMS & WhatsApp' : channel === 'whatsapp' ? 'WhatsApp' : 'SMS'}.`
                });
                setMessage('');
                setWaMediaUrl('');
                setWaFileName('');
                if (onRefreshData) onRefreshData();
            }
        } catch (e: any) {
            console.error('Dispatch Error:', e);
            setStatus({ type: 'error', message: `Critical error during dispatch: ${e.message}` });
        }

        setTimeout(() => setStatus({ type: 'idle', message: '' }), 5000);
    };

    const handleQueueToOutbox = async () => {
        if (!currentInstitution) return;
        setStatus({ type: 'sending', message: 'Queuing messages to outbox...' });
        try {
            const outboxMessages = validRecipients.map(user => {
                const resolvedMsg = resolveMessageForRecipient(message, user);
                return {
                    id: `ob_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
                    institutionId: currentInstitution.id,
                    recipient: user.phoneNumber || '',
                    message: resolvedMsg,
                    units: Math.max(1, Math.ceil(resolvedMsg.length / 160)),
                    status: 'pending',
                    createdAt: new Date().toISOString()
                };
            });

            // Bulk save to outbox
            await apiService.saveToSmsOutbox(outboxMessages);
            setStatus({ type: 'success', message: `${outboxMessages.length} messages queued to outbox.` });
            setMessage('');
            setTimeout(() => setStatus({ type: 'idle', message: '' }), 5000);
        } catch (err) {
            console.error('Failed to queue to outbox:', err);
            setStatus({ type: 'error', message: 'Failed to queue messages.' });
        }
    };

    const handleRetryOutbox = async (item: SmsOutbox) => {
        const totalUnitsRequired = item.units;
        if ((smsBalance || 0) < totalUnitsRequired) {
            alert(`Insufficient balance to send this message (${totalUnitsRequired} units required).`);
            return;
        }

        try {
            const result = await onSendSms(item.recipient, item.message, smsConfig, item.units, item.institutionId);
            if (result.success) {
                await apiService.removeFromSmsOutbox(item.id);
                fetchOutbox();
                if (onRefreshData) onRefreshData();
            } else {
                alert(`Failed to retry: ${result.message}`);
            }
        } catch (err) {
            console.error('Retry error:', err);
        }
    };

    const handleRetryAllOutbox = async () => {
        const totalPending = smsOutbox.length;
        if (totalPending === 0) return;

        let processed = 0;
        let success = 0;
        let balance = smsBalance || 0;

        setStatus({ type: 'sending', message: `Retrying ${totalPending} messages...` });

        for (const item of smsOutbox) {
            if (balance < item.units) break;

            try {
                const result = await onSendSms(item.recipient, item.message, smsConfig, item.units, item.institutionId);
                if (result.success) {
                    await apiService.removeFromSmsOutbox(item.id);
                    success++;
                    balance -= item.units;
                }
            } catch (err) {
                console.error('Retry all error at item', item.id, err);
            }
            processed++;
        }

        setStatus({ type: 'success', message: `Processed ${processed} messages. Successfully sent: ${success}.` });
        fetchOutbox();
        if (onRefreshData) onRefreshData();
        setTimeout(() => setStatus({ type: 'idle', message: '' }), 5000);
    };

    const handleRecipientTargetChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        setRecipientTarget(e.target.value);
        setSelectedId('');
        setSearchTerm('');
        setSelectedGrades([]);
        setSelectedStream('all');
        setIsRecipientPreviewOpen(false);
    };

    const handleToggleGrade = (grade: string) => {
        setSelectedGrades(prev => {
            if (prev.includes(grade)) {
                return prev.filter(g => g !== grade);
            } else {
                return [...prev, grade];
            }
        });
        setSelectedId('');
    };

    const handleSelectAllGrades = () => {
        setSelectedGrades(distinctGradeOptions.map((opt: any) => opt.grade));
        setSelectedId('');
    };

    const handleClearAllGrades = () => {
        setSelectedGrades([]);
        setSelectedId('');
    };

    const handleGradeDropdownChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const val = e.target.value;
        if (val === 'all') {
            handleSelectAllGrades();
        } else if (val) {
            setSelectedGrades([val]);
            setSelectedId(val);
        } else {
            handleClearAllGrades();
        }
    };

    const renderSecondarySelector = () => {
        switch (recipientTarget) {
            case 'individual':
                return (
                    <>
                        <input
                            type="text"
                            placeholder={isChurch ? "Search for member/worker by name..." : "Search for user by name, ID, admission no or grade..."}
                            value={searchTerm}
                            onChange={e => setSearchTerm(e.target.value)}
                            className="form-input mt-1"
                        />
                        <select
                            value={selectedId}
                            onChange={e => setSelectedId(e.target.value)}
                            required
                            className="form-select mt-2"
                            aria-label="Select individual recipient"
                        >
                            <option value="" disabled>Select a user ({filteredUsersForIndividualSelection.length} found)</option>
                             {filteredUsersForIndividualSelection.map(user => {
                                const sGrade = getStudentGrade(user);
                                const isStud = user.role === 'student' || user.role === 'member' || user.role === 'church_member';
                                const roleLabel = isChurch && isStud ? 'Member' : (isStud && sGrade ? `${sGrade} Student` : user.role);
                                const phone = resolveUserPhone(user) || user.phoneNumber || 'No phone';
                                return (
                                    <option key={user.id} value={user.id}>
                                        {user.name} ({roleLabel}) - {phone}
                                    </option>
                                );
                            })}
                        </select>
                    </>
                );
            case 'grade':
                return (
                    <div className="space-y-3 mt-2 p-4 bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm animate-in fade-in duration-200">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div>
                                <label className="block text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                                    <span>🏫</span>
                                    <span>{isChurch ? 'Select Age Group / Class' : 'Select Academic Grade / Class'}</span>
                                </label>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                    Pick one or multiple classes to message students and guardians.
                                </p>
                            </div>
                            <div className="flex items-center gap-1.5 self-start sm:self-auto">
                                <button
                                    type="button"
                                    onClick={handleSelectAllGrades}
                                    className="px-2.5 py-1 text-[10px] font-black uppercase tracking-wider rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-600 dark:bg-indigo-950/60 dark:hover:bg-indigo-900/80 dark:text-indigo-400 transition-all cursor-pointer shadow-xs active:scale-95"
                                >
                                    Select All
                                </button>
                                <button
                                    type="button"
                                    onClick={handleClearAllGrades}
                                    className="px-2.5 py-1 text-[10px] font-black uppercase tracking-wider rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-400 transition-all cursor-pointer shadow-xs active:scale-95"
                                >
                                    Clear
                                </button>
                            </div>
                        </div>

                        {/* Quick Dropdown Picker */}
                        <div>
                            <select
                                value={selectedGrades.length === 1 ? selectedGrades[0] : (selectedGrades.length === distinctGradeOptions.length && distinctGradeOptions.length > 0 ? 'all' : '')}
                                onChange={handleGradeDropdownChange}
                                className="form-select w-full text-xs font-semibold"
                                aria-label="Select Grade / Class dropdown"
                            >
                                <option value="" disabled>Choose a grade (or select chips below)...</option>
                                <option value="all">
                                    ⭐ All Grades ({distinctGradeOptions.length} classes • {allStudentsList.length} total students)
                                </option>
                                {distinctGradeOptions.map((opt: any) => (
                                    <option key={opt.grade} value={opt.grade}>
                                        {opt.grade} ({opt.studentCount} student{opt.studentCount === 1 ? '' : 's'})
                                    </option>
                                ))}
                            </select>
                        </div>

                        {/* Interactive Multi-Select Badges / Chips */}
                        <div>
                            <div className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1.5 flex items-center justify-between">
                                <span>Filter by Specific Grades (Click to toggle)</span>
                                <span className="text-indigo-600 dark:text-indigo-400 lowercase font-bold">{selectedGrades.length} selected</span>
                            </div>
                            <div className="flex flex-wrap gap-1.5 max-h-48 overflow-y-auto pr-1">
                                {distinctGradeOptions.length > 0 ? (
                                    distinctGradeOptions.map((opt: any) => {
                                        const isSelected = selectedGrades.includes(opt.grade);
                                        return (
                                            <button
                                                key={opt.grade}
                                                type="button"
                                                onClick={() => handleToggleGrade(opt.grade)}
                                                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border active:scale-95 cursor-pointer ${
                                                    isSelected
                                                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm shadow-indigo-600/20'
                                                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-400 dark:hover:border-indigo-500'
                                                }`}
                                            >
                                                <span>{isSelected ? '✓' : '+'}</span>
                                                <span>{opt.grade}</span>
                                                <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-black ${
                                                    isSelected 
                                                        ? 'bg-white/20 text-white' 
                                                        : 'bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400'
                                                }`}>
                                                    {opt.studentCount}
                                                </span>
                                            </button>
                                        );
                                    })
                                ) : (
                                    <div className="p-3 text-xs text-slate-400 italic bg-white dark:bg-slate-800/40 rounded-xl border border-dashed border-slate-200 dark:border-slate-700 w-full text-center">
                                        No grades detected from enrolled students or courses. You can still message students via "All Students" or "By Course".
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Stream Filter (if streams exist) */}
                        {availableStreamsForSelectedGrades.length > 0 && (
                            <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800/80">
                                <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1.5">
                                    Stream / Arm Filter (Optional)
                                </label>
                                <div className="flex flex-wrap gap-1.5">
                                    <button
                                        type="button"
                                        onClick={() => setSelectedStream('all')}
                                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all border cursor-pointer ${
                                            selectedStream === 'all'
                                                ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                                                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:border-slate-400'
                                        }`}
                                    >
                                        All Streams
                                    </button>
                                    {availableStreamsForSelectedGrades.map(st => (
                                        <button
                                            key={st}
                                            type="button"
                                            onClick={() => setSelectedStream(st)}
                                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all border cursor-pointer ${
                                                selectedStream === st
                                                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                                                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:border-slate-400'
                                            }`}
                                        >
                                            Stream {st}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Contact Target Selector (Parents & Students vs Parents Only vs Students Only) */}
                        <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                                Contact Target
                            </span>
                            <div className="flex items-center gap-1 bg-white dark:bg-slate-800 p-0.5 rounded-xl border border-slate-200 dark:border-slate-700 text-[10px] font-bold">
                                <button
                                    type="button"
                                    onClick={() => setPhoneTarget('parents_and_students')}
                                    className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                                        phoneTarget === 'parents_and_students'
                                            ? 'bg-indigo-600 text-white shadow-sm'
                                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-800'
                                    }`}
                                    title="Sends to Parent/Guardian phone first, or Student phone if no parent phone"
                                >
                                    👨‍👩‍👦 Parents & Students
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setPhoneTarget('parents_only')}
                                    className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                                        phoneTarget === 'parents_only'
                                            ? 'bg-indigo-600 text-white shadow-sm'
                                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-800'
                                    }`}
                                    title="Only sends to Parent/Guardian phone numbers"
                                >
                                    👨‍👩‍👦 Parents Only
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setPhoneTarget('students_only')}
                                    className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                                        phoneTarget === 'students_only'
                                            ? 'bg-indigo-600 text-white shadow-sm'
                                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-800'
                                    }`}
                                    title="Only sends to Student personal numbers"
                                >
                                    🎓 Students Only
                                </button>
                            </div>
                        </div>

                        {/* Summary & Live Preview Toggle */}
                        <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 bg-white/70 dark:bg-slate-800/70 p-2.5 rounded-xl border border-slate-200/50 dark:border-slate-700/50">
                            <span className="font-semibold flex items-center gap-1.5 truncate">
                                <span>🎯</span>
                                <span className="truncate">
                                    {selectedGrades.length === 0
                                        ? 'No grade selected (click chips above or choose from dropdown)'
                                        : `${selectedGrades.length} Grade${selectedGrades.length === 1 ? '' : 's'}: ${selectedGrades.join(', ')}`}
                                    {selectedStream !== 'all' && ` • Stream ${selectedStream}`}
                                </span>
                            </span>
                            <div className="flex items-center gap-2 shrink-0">
                                <span className="font-black text-indigo-600 dark:text-indigo-400">
                                    {validRecipients.length} Recipient{validRecipients.length === 1 ? '' : 's'}
                                </span>
                                {validRecipients.length > 0 && (
                                    <button
                                        type="button"
                                        onClick={() => setIsRecipientPreviewOpen(!isRecipientPreviewOpen)}
                                        className="text-[10px] font-black uppercase text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 hover:underline cursor-pointer"
                                    >
                                        {isRecipientPreviewOpen ? 'Hide' : 'Preview'}
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* Live Recipient Preview Drawer */}
                        {isRecipientPreviewOpen && validRecipients.length > 0 && (
                            <div className="max-h-52 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/60 p-2 text-xs divide-y divide-slate-100 dark:divide-slate-800 animate-in fade-in duration-200">
                                <div className="py-1 px-2 font-black text-[10px] uppercase tracking-wider text-slate-400 grid grid-cols-12 gap-2">
                                    <span className="col-span-5">Student / Recipient</span>
                                    <span className="col-span-3">Grade / Stream</span>
                                    <span className="col-span-4 text-right">Phone Number</span>
                                </div>
                                {validRecipients.slice(0, 100).map(u => {
                                    const sGrade = getStudentGrade(u);
                                    const sStream = resolveRealStudentStream(u, studentEnrollments || [], courses || []);
                                    return (
                                        <div key={u.id || u.phoneNumber} className="py-1.5 px-2 grid grid-cols-12 gap-2 items-center hover:bg-slate-50 dark:hover:bg-slate-800/40 rounded-lg">
                                            <span className="col-span-5 font-bold text-slate-800 dark:text-slate-200 truncate">
                                                {u.name}
                                                {(u.admissionNumber || (u as any).admission_number) && (
                                                    <span className="ml-1 text-[10px] text-slate-400 font-normal">({u.admissionNumber || (u as any).admission_number})</span>
                                                )}
                                            </span>
                                            <span className="col-span-3 text-[11px] text-slate-600 dark:text-slate-400 truncate">
                                                {sGrade || '—'}{sStream && sStream !== '—' ? ` (${sStream})` : ''}
                                            </span>
                                            <span className="col-span-4 text-right font-mono text-[11px] text-emerald-600 dark:text-emerald-400 truncate font-semibold">
                                                {u.phoneNumber || '—'}
                                            </span>
                                        </div>
                                    );
                                })}
                                {validRecipients.length > 100 && (
                                    <div className="py-1.5 text-center text-[10px] text-slate-400 italic">
                                        Showing first 100 of {validRecipients.length} recipients...
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                );
            case 'department':
                return (
                    <select value={selectedId} onChange={e => setSelectedId(e.target.value)} required className="form-select mt-1" aria-label="Select department">
                        <option value="" disabled>Select a department</option>
                        {departmentOptions.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                    </select>
                );
            case 'course':
                return (
                    <select value={selectedId} onChange={e => setSelectedId(e.target.value)} required className="form-select mt-1" aria-label="Select course">
                        <option value="" disabled>Select a course</option>
                        {courseOptions.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                );
            case 'institution':
                return institutions ? (
                    <div className="grid grid-cols-2 gap-2 mt-1">
                        <select value={selectedId} onChange={e => setSelectedId(e.target.value)} required className="form-select" aria-label="Select institution">
                            <option value="" disabled>Select an institution</option>
                            {institutions.map(i => <option key={i.id} value={i.id}>{i.name}</option>)}
                        </select>
                        <select value={selectedInstitutionRoleFilter} onChange={e => setSelectedInstitutionRoleFilter(e.target.value as any)} required className="form-select" aria-label="Select role within institution">
                            <option value="all">All Users</option>
                            <option value="admins">Admins Only</option>
                        </select>
                    </div>
                ) : null;
            case 'all_leads':
                return leadModelOptions.length > 0 ? (
                    <div className="mt-1">
                        <label className="text-[10px] font-black uppercase text-slate-400 tracking-widest ml-1">Filter by Interested Model</label>
                        <select 
                            value={leadModelFilter} 
                            onChange={e => setLeadModelFilter(e.target.value)} 
                            className="form-select mt-1"
                        >
                            <option value="all">All Models ({leadModelOptions.length})</option>
                            {leadModelOptions.map(model => (
                                <option key={model} value={model}>{model}</option>
                            ))}
                        </select>
                    </div>
                ) : null;
            case 'phone_contacts':
                return (
                    <div className="mt-2 p-4 bg-slate-50 dark:bg-slate-900/40 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3">
                        <div className="flex justify-between items-center">
                            <span className="text-xs font-bold text-slate-700 dark:text-slate-200">Phone Address Book Import</span>
                            <span className="text-[10px] font-black uppercase text-emerald-500">
                                {importedPhoneContacts.length} Contacts Selected
                            </span>
                        </div>
                        <button
                            type="button"
                            onClick={handleImportFromDeviceContacts}
                            className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-black text-xs uppercase tracking-widest transition-all shadow flex items-center justify-center gap-2 cursor-pointer active:scale-95"
                        >
                            <span>📱 Open Phone Address Book Picker</span>
                        </button>
                    </div>
                );
            case 'csv_contacts':
                return (
                    <div className="mt-2 p-4 bg-slate-50 dark:bg-slate-900/40 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3">
                        <div className="flex justify-between items-center">
                            <span className="text-xs font-bold text-slate-700 dark:text-slate-200">Upload Contact File (CSV / TXT / Excel)</span>
                            <span className="text-[10px] font-black uppercase text-emerald-500">
                                {importedPhoneContacts.length} Contacts Loaded
                            </span>
                        </div>
                        <input
                            type="file"
                            accept=".csv,.txt,.vcf,.xlsx"
                            onChange={handleImportFromCsvFile}
                            className="w-full text-xs font-bold text-slate-500 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-black file:uppercase file:bg-indigo-600 file:text-white hover:file:bg-indigo-500 cursor-pointer"
                        />
                    </div>
                );
            default:
                return null;
        }
    };

    const renderOutboxTab = () => {
        if (isLoadingOutbox) {
            return (
                <div className="flex flex-col items-center justify-center py-12 text-slate-400">
                    <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mb-4" />
                    <p className="text-sm font-medium">Loading outbox...</p>
                </div>
            );
        }

        if (smsOutbox.length === 0) {
            return (
                <div className="text-center py-12 bg-slate-50 dark:bg-slate-900/20 rounded-xl border border-dashed border-slate-200 dark:border-slate-700">
                    <p className="text-slate-500 dark:text-slate-400">Outbox is empty.</p>
                </div>
            );
        }

        return (
            <div className="space-y-4">
                <div className="flex justify-between items-center mb-2">
                    <p className="text-xs font-medium text-slate-500">{smsOutbox.length} messages waiting to be sent.</p>
                    <button 
                        onClick={handleRetryAllOutbox}
                        className="bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-black uppercase tracking-widest px-4 py-2 rounded-xl transition-all"
                    >
                        Retry All
                    </button>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead>
                            <tr className="border-b border-slate-100 dark:border-slate-700 text-[10px] font-black uppercase text-slate-400 tracking-widest">
                                <th className="py-3 px-4">Date</th>
                                <th className="py-3 px-4">Recipient</th>
                                <th className="py-3 px-4">Message</th>
                                <th className="py-3 px-4 text-center">Units</th>
                                <th className="py-3 px-4 text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                            {smsOutbox.map(item => (
                                <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/40 transition-colors">
                                    <td className="py-3 px-4 whitespace-nowrap text-slate-500">
                                        {new Date(item.createdAt).toLocaleDateString()}
                                    </td>
                                    <td className="py-3 px-4 font-medium text-slate-700 dark:text-slate-200">
                                        {item.recipient}
                                    </td>
                                    <td className="py-3 px-4 min-w-[200px] max-w-xs truncate text-slate-600 dark:text-slate-400">
                                        {item.message}
                                    </td>
                                    <td className="py-3 px-4 text-center text-[10px] font-bold">
                                        {item.units}
                                    </td>
                                    <td className="py-3 px-4 text-right">
                                        <button 
                                            onClick={() => handleRetryOutbox(item)}
                                            className="text-indigo-600 hover:text-indigo-800 font-bold text-xs"
                                        >
                                            Retry
                                        </button>
                                        <button 
                                            onClick={async () => {
                                                if (confirm('Delete from outbox?')) {
                                                    await apiService.removeFromSmsOutbox(item.id);
                                                    fetchOutbox();
                                                }
                                            }}
                                            className="text-red-600 hover:text-red-800 font-bold text-xs ml-3"
                                        >
                                            Delete
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        );
    };
    const renderHistoryTab = () => {
        if (isLoadingLogs) {
            return (
                <div className="flex flex-col items-center justify-center py-12 text-slate-400">
                    <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mb-4" />
                    <p className="text-sm font-medium">Loading history...</p>
                </div>
            );
        }

        const combinedLogs = [
            ...(historyFilter === 'whatsapp' ? [] : smsLogs.map(l => ({
                id: l.id,
                channel: 'sms' as const,
                recipient: l.recipient,
                recipientName: undefined as string | undefined,
                message: l.message,
                units: l.units,
                status: l.status,
                mediaUrl: undefined as string | undefined,
                createdAt: l.createdAt
            }))),
            ...(historyFilter === 'sms' ? [] : whatsappLogs.map(w => ({
                id: w.id,
                channel: 'whatsapp' as const,
                recipient: w.recipient,
                recipientName: w.recipient_name,
                message: w.content || (w.media_url ? `[Document Attachment] ${w.file_name || 'Document'}` : ''),
                units: 0,
                status: w.status,
                mediaUrl: w.media_url,
                createdAt: w.created_at
            })))
        ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

        if (combinedLogs.length === 0) {
            return (
                <div className="text-center py-12 bg-slate-50 dark:bg-slate-900/20 rounded-xl border border-dashed border-slate-200 dark:border-slate-700">
                    <p className="text-slate-500 dark:text-slate-400">No dispatch history found.</p>
                </div>
            );
        }

        return (
            <div className="space-y-4">
                {/* Filter Pills */}
                <div className="flex items-center gap-2">
                    <button
                        onClick={() => setHistoryFilter('all')}
                        className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all ${
                            historyFilter === 'all'
                                ? 'bg-indigo-600 text-white shadow-sm'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-700'
                        }`}
                    >
                        All ({smsLogs.length + whatsappLogs.length})
                    </button>
                    <button
                        onClick={() => setHistoryFilter('sms')}
                        className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1 ${
                            historyFilter === 'sms'
                                ? 'bg-sky-600 text-white shadow-sm'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-700'
                        }`}
                    >
                        <span>📱</span> SMS ({smsLogs.length})
                    </button>
                    <button
                        onClick={() => setHistoryFilter('whatsapp')}
                        className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1 ${
                            historyFilter === 'whatsapp'
                                ? 'bg-emerald-600 text-white shadow-sm'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-700'
                        }`}
                    >
                        <span>💬</span> WhatsApp ({whatsappLogs.length})
                    </button>
                </div>

                {/* Desktop Table View */}
                <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead>
                            <tr className="border-b border-slate-100 dark:border-slate-700 text-[10px] font-black uppercase text-slate-400 tracking-widest">
                                <th className="py-3 px-4">Channel</th>
                                <th className="py-3 px-4">Date</th>
                                <th className="py-3 px-4">Recipient</th>
                                <th className="py-3 px-4">Message</th>
                                <th className="py-3 px-4 text-center">Cost / Units</th>
                                <th className="py-3 px-4 text-center">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                            {combinedLogs.map(log => (
                                <tr key={log.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/40 transition-colors">
                                    <td className="py-3 px-4 whitespace-nowrap">
                                        {log.channel === 'whatsapp' ? (
                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                                                💬 WhatsApp
                                            </span>
                                        ) : (
                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-sky-100 text-sky-800 dark:bg-sky-950/40 dark:text-sky-300">
                                                📱 SMS
                                            </span>
                                        )}
                                    </td>
                                    <td className="py-3 px-4 whitespace-nowrap text-slate-500">
                                        {(() => {
                                            const date = new Date(log.createdAt);
                                            const isValid = !isNaN(date.getTime());
                                            return (
                                                <>
                                                    {isValid ? date.toLocaleDateString() : 'Invalid Date'}
                                                    <span className="block text-[10px] opacity-60">
                                                        {isValid ? date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : log.createdAt}
                                                    </span>
                                                </>
                                            );
                                        })()}
                                    </td>
                                    <td className="py-3 px-4 font-medium text-slate-700 dark:text-slate-200">
                                        <div>
                                            <span>{log.recipient}</span>
                                            {log.recipientName && (
                                                <span className="block text-[10px] text-slate-400 font-bold">{log.recipientName}</span>
                                            )}
                                        </div>
                                    </td>
                                    <td className="py-3 px-4 min-w-[200px] max-w-xs truncate text-slate-600 dark:text-slate-400" title={log.message}>
                                        <span>{log.message}</span>
                                        {log.mediaUrl && (
                                            <a
                                                href={log.mediaUrl}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="block text-[10px] font-bold text-emerald-600 hover:underline mt-0.5"
                                            >
                                                📎 View Document Attachment
                                            </a>
                                        )}
                                    </td>
                                    <td className="py-3 px-4 text-center">
                                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                            log.channel === 'whatsapp'
                                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400'
                                                : 'bg-slate-100 dark:bg-slate-800'
                                        }`}>
                                            {log.channel === 'whatsapp' ? 'Free (GW)' : `${log.units} units`}
                                        </span>
                                    </td>
                                    <td className="py-3 px-4 text-center">
                                        <span className={`capitalize text-[10px] font-black px-2 py-0.5 rounded-full ${
                                            log.status === 'sent' || log.status === 'delivered'
                                                ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                                                : log.status === 'failed'
                                                ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400'
                                                : 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
                                        }`}>
                                            {log.status}
                                        </span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {/* Mobile Card View */}
                <div className="md:hidden space-y-3">
                    {combinedLogs.map(log => {
                        const date = new Date(log.createdAt);
                        const isValid = !isNaN(date.getTime());
                        return (
                            <div key={log.id} className="p-4 bg-slate-50 dark:bg-slate-900/40 rounded-2xl border border-slate-100 dark:border-slate-800">
                                <div className="flex justify-between items-start mb-3">
                                    <div className="flex flex-col">
                                        <div className="flex items-center gap-1.5 mb-1">
                                            {log.channel === 'whatsapp' ? (
                                                <span className="text-[9px] font-black text-emerald-600 bg-emerald-100 dark:bg-emerald-950/40 px-2 py-0.5 rounded-md">
                                                    💬 WhatsApp
                                                </span>
                                            ) : (
                                                <span className="text-[9px] font-black text-sky-600 bg-sky-100 dark:bg-sky-950/40 px-2 py-0.5 rounded-md">
                                                    📱 SMS
                                                </span>
                                            )}
                                        </div>
                                        <span className="text-[10px] font-black uppercase text-slate-400 tracking-widest">
                                            {isValid ? date.toLocaleDateString() : 'Invalid Date'}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <span className="bg-white dark:bg-slate-800 px-2 py-1 rounded-lg text-[9px] font-black border border-slate-100 dark:border-slate-700">
                                            {log.channel === 'whatsapp' ? 'Free' : `${log.units} Units`}
                                        </span>
                                        <span className={`capitalize text-[8px] font-black px-2 py-1 rounded-full ${
                                            log.status === 'sent' || log.status === 'delivered' ? 'bg-green-100 text-green-700' : 'bg-rose-100 text-rose-700'
                                        }`}>
                                            {log.status}
                                        </span>
                                    </div>
                                </div>
                                <div className="mb-2">
                                    <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest mb-0.5">Recipient</p>
                                    <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                                        {log.recipient} {log.recipientName ? `(${log.recipientName})` : ''}
                                    </p>
                                </div>
                                <div className="p-3 bg-white dark:bg-slate-800 rounded-xl text-xs text-slate-600 dark:text-slate-400 italic border border-slate-50 dark:border-slate-700/50">
                                    "{log.message}"
                                    {log.mediaUrl && (
                                        <a href={log.mediaUrl} target="_blank" rel="noreferrer" className="block text-[10px] font-bold text-emerald-600 hover:underline mt-1 not-italic">
                                            📎 Attachment: {log.mediaUrl}
                                        </a>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        );
    };

    const renderTransactionsTab = () => {
        return (
            <div className="animate-fade-in-up space-y-4">
                <div className="overflow-x-auto bg-white dark:bg-slate-900/40 rounded-3xl border border-slate-100 dark:border-slate-800 p-2">
                    <table className="w-full text-left text-sm">
                        <thead>
                            <tr className="border-b border-slate-100 dark:border-slate-800 text-[10px] font-black uppercase text-slate-400 tracking-widest">
                                <th className="py-4 px-6">Date</th>
                                <th className="py-4 px-6">Reference</th>
                                <th className="py-4 px-6">Amount</th>
                                <th className="py-4 px-6">Provider</th>
                                <th className="py-4 px-6">Status</th>
                                <th className="py-4 px-6 text-right">Receipt</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50 dark:divide-slate-800/50">
                            {smsTransactions.length > 0 ? smsTransactions.map(txn => (
                                <tr key={txn.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/20 transition-colors">
                                    <td className="py-4 px-6 whitespace-nowrap text-[10px] font-medium text-slate-500">
                                        {new Date(txn.timestamp).toLocaleDateString()}
                                        <span className="block opacity-50">{new Date(txn.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                    </td>
                                    <td className="py-4 px-6 font-mono text-xs text-slate-700 dark:text-slate-300">
                                        {txn.transactionId || txn.id}
                                        {txn.metadata?.units && <span className="ml-2 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 px-2 py-0.5 rounded text-[8px] font-bold">{txn.metadata.units} Units</span>}
                                    </td>
                                    <td className="py-4 px-6 font-bold text-slate-900 dark:text-white">
                                        KES {txn.amount?.toLocaleString()}
                                    </td>
                                    <td className="py-4 px-6 text-[10px] uppercase font-black text-slate-400">
                                        {txn.provider}
                                    </td>
                                    <td className="py-4 px-6">
                                        <span className={`px-2 py-1 rounded-full text-[8px] font-black uppercase ${txn.status === 'completed' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'}`}>
                                            {txn.status}
                                        </span>
                                    </td>
                                    <td className="py-4 px-6 text-right">
                                        <button
                                            onClick={() => setSelectedTransactionForReceipt(txn)}
                                            className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/40 dark:hover:bg-indigo-900/50 text-indigo-600 dark:text-indigo-400 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all"
                                        >
                                            View Receipt
                                        </button>
                                    </td>
                                </tr>
                            )) : (
                                <tr>
                                    <td colSpan={6} className="py-12 text-center text-slate-400 text-xs italic">
                                        No purchase history found.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        );
    };

    return (
        <div className="bg-white dark:bg-slate-800 p-6 rounded-lg shadow-sm">
            {/* Perpetual Lifetime Free Status Banner */}
            <div className="mb-5 p-4 bg-gradient-to-r from-emerald-950 via-slate-900 to-indigo-950 rounded-2xl border border-emerald-500/30 text-white flex flex-col md:flex-row justify-between items-start md:items-center gap-3 shadow-md">
                <div className="flex items-center gap-3">
                    <span className="text-xl">🟢</span>
                    <div>
                        <div className="flex items-center gap-2">
                            <h4 className="font-black text-sm uppercase italic tracking-tight">Perpetual Lifetime Free SMS Broadcaster</h4>
                            <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-300 rounded-full border border-emerald-500/30 text-[8px] font-black uppercase">Unblocked for Life</span>
                        </div>
                        <p className="text-[10px] text-slate-300 font-bold uppercase tracking-wider mt-0.5">
                            Software access is 100% free forever — top up SMS units anytime via M-Pesa based on usage!
                        </p>
                    </div>
                </div>
                <button
                    onClick={() => setIsBuySMSModalOpen(true)}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer shadow-md flex items-center gap-1.5 active:scale-95 shrink-0"
                >
                    <span>💳 Buy SMS Units (Pay-As-You-Go)</span>
                </button>
            </div>

            <div className="flex items-center justify-between mb-6">
                <div className="flex flex-col gap-1">
                    <h3 className="text-xl font-semibold">{isFinancialSacco ? 'SACCO Communications Hub' : isRetailAgency ? 'Communications Hub' : 'Broadcaster'}</h3>
                    <div className="flex gap-4 mt-1">
                        <button
                            onClick={() => setActiveTab('compose')}
                            className={`text-xs font-black uppercase tracking-widest pb-1 border-b-2 transition-all ${activeTab === 'compose' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-400 hover:text-slate-600'}`}
                        >
                            Compose
                        </button>
                        <button
                            onClick={() => setActiveTab('history')}
                            className={`text-xs font-black uppercase tracking-widest pb-1 border-b-2 transition-all ${activeTab === 'history' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-400 hover:text-slate-600'}`}
                        >
                            Sent History
                        </button>
                        <button
                            onClick={() => setActiveTab('outbox')}
                            className={`text-xs font-black uppercase tracking-widest pb-1 border-b-2 transition-all ${activeTab === 'outbox' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-400 hover:text-slate-600'}`}
                        >
                            Outbox {smsOutbox.length > 0 && <span className="ml-1 bg-red-500 text-white text-[8px] px-1.5 py-0.5 rounded-full">{smsOutbox.length}</span>}
                        </button>
                        <button
                            onClick={() => setActiveTab('transactions')}
                            className={`text-xs font-black uppercase tracking-widest pb-1 border-b-2 transition-all ${activeTab === 'transactions' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-400 hover:text-slate-600'}`}
                        >
                            Purchases
                        </button>
                        {moduleContext === 'school' && (
                            <>
                                <button
                                    onClick={() => setActiveTab('parent_inbox')}
                                    className={`text-xs font-black uppercase tracking-widest pb-1 border-b-2 transition-all ${activeTab === 'parent_inbox' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-400 hover:text-slate-600'}`}
                                >
                                    Parent Inbox {parentInboxCount > 0 && <span className="ml-1 bg-indigo-600 text-white text-[8px] px-1.5 py-0.5 rounded-full">{parentInboxCount}</span>}
                                </button>
                                <button
                                    onClick={() => setActiveTab('parent_adoption')}
                                    className={`text-xs font-black uppercase tracking-widest pb-1 border-b-2 transition-all ${activeTab === 'parent_adoption' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-400 hover:text-slate-600'}`}
                                >
                                    Parent Adoption
                                </button>
                            </>
                        )}
                    </div>
                </div>
                {(smsBalance !== undefined || ['admin', 'head_teacher', 'hod', 'tto', 'dos', 'deputy', 'super_admin', 'academics_officer', 'boarding_master', 'property_admin', 'carwash_admin', 'agrovet_admin', 'transport_admin', 'retail_agent', 'retail_admin', 'director', 'manager'].includes(currentUser?.role || '')) && (
                    <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-900/40 px-4 py-2 rounded-xl border border-slate-100 dark:border-slate-700">
                        <span className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Balance</span>
                        <span className={`text-sm font-black ${(smsBalance || 0) < 50 ? 'text-amber-500' : 'text-slate-900 dark:text-white'}`}>
                            {(smsBalance || 0)?.toLocaleString()} Units
                        </span>
                        {(smsBalance || 0) < 10 && (
                            <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse ml-1" />
                        )}
                        <button
                            onClick={() => setIsBuySMSModalOpen(true)}
                            className="ml-4 bg-indigo-600 hover:bg-indigo-700 text-white font-black text-[9px] uppercase tracking-widest px-3 py-1.5 rounded-lg transition-all shadow-sm active:scale-95 flex items-center gap-1.5"
                        >
                            <PlusIcon className="w-3.5 h-3.5" />
                            Top Up
                        </button>
                    </div>
                )}
            </div>
            {activeTab === 'compose' ? (
                <div className="flex flex-col lg:flex-row gap-8">
                    <div className="flex-1 space-y-4">
                        {/* Channel Switcher */}
                        <div>
                            <label className="block text-xs font-black uppercase tracking-wider text-slate-500 mb-2">
                                Dispatch Channel
                            </label>
                            <div className="grid grid-cols-3 gap-2 p-1 bg-slate-100 dark:bg-slate-900 rounded-2xl border border-slate-200/60 dark:border-slate-800">
                                <button
                                    type="button"
                                    onClick={() => setChannel('sms')}
                                    className={`py-2.5 px-3 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 ${
                                        channel === 'sms'
                                            ? 'bg-white dark:bg-slate-800 text-indigo-600 shadow-sm'
                                            : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
                                    }`}
                                >
                                    <span>📱</span>
                                    <span>SMS</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setChannel('whatsapp')}
                                    className={`py-2.5 px-3 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 ${
                                        channel === 'whatsapp'
                                            ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/20'
                                            : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
                                    }`}
                                >
                                    <span>💬</span>
                                    <span>WhatsApp</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setChannel('both')}
                                    className={`py-2.5 px-3 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 ${
                                        channel === 'both'
                                            ? 'bg-gradient-to-r from-indigo-600 to-emerald-600 text-white shadow-sm'
                                            : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
                                    }`}
                                >
                                    <span>⚡</span>
                                    <span>Multi-Channel</span>
                                </button>
                            </div>
                        </div>

                        {/* WhatsApp Gateway Status Banner */}
                        {(channel === 'whatsapp' || channel === 'both') && (
                            <div className={`p-3 rounded-xl border flex items-center justify-between text-xs ${
                                waStatus?.isConnected
                                    ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 text-emerald-800 dark:text-emerald-300'
                                    : 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 text-amber-800 dark:text-amber-300'
                            }`}>
                                <div className="flex items-center gap-2">
                                    <span className={`w-2.5 h-2.5 rounded-full ${waStatus?.isConnected ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`} />
                                    <span className="font-bold">
                                        {waStatus?.isConnected
                                            ? `WhatsApp Gateway Online (+${waStatus.phoneNumber || (moduleContext === 'retail' ? 'Store Handset' : 'School Handset')})`
                                            : 'WhatsApp Gateway Unpaired / Demo Mode (Messages will queue in audit logs)'}
                                    </span>
                                </div>
                                <span className="text-[10px] font-black uppercase tracking-wider opacity-75">
                                    Zero SMS credits consumed
                                </span>
                            </div>
                        )}

                        <div>
                            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Recipient Group</label>
                            <select value={recipientTarget} onChange={handleRecipientTargetChange} className="form-select mt-1" aria-label="Select recipient group">
                                {moduleContext === 'retail' ? (
                                    <>
                                        <option value="individual">Individual Customer / Staff</option>
                                        <option value="all_customers">All Retail Customers</option>
                                        <option value="all_staff">All Store Staff &amp; Sales Agents</option>
                                        <option value="phone_contacts">📱 Import from Phone Address Book</option>
                                        <option value="csv_contacts">📁 Upload CSV / File Contacts</option>
                                    </>
                                ) : moduleContext === 'carwash' ? (
                                    <>
                                        <option value="individual">Individual Recipient</option>
                                        <option value="all_staff">All Staff</option>
                                        <option value="all_customers">All Customers</option>
                                    </>
                                ) : moduleContext === 'property' ? (
                                    <>
                                        <option value="individual">Individual Recipient</option>
                                        <option value="all_staff">All Staff</option>
                                        <option value="all_tenants">All Tenants</option>
                                        <option value="all_landlords">All Landlords</option>
                                    </>
                                ) : moduleContext === 'cooperative' ? (
                                    <>
                                        <option value="individual">Individual Member</option>
                                        <option value="all_farmers">All Farmers</option>
                                        <option value="all_riders">All Riders (Logistics)</option>
                                        <option value="all_coop_staff">Cooperative Staff / Admins</option>
                                        <option value="all_coop_members">All Cooperative Members</option>
                                    </>
                                ) : moduleContext === 'auto_marketplace' ? (
                                    <>
                                        <option value="individual">Individual Recipient</option>
                                        <option value="all_staff">All Staff (Admins & Sales)</option>
                                        <option value="all_leads">Showroom Leads (Prospects)</option>
                                        <option value="all_customers">All Customers (Buyers)</option>
                                    </>
                                ) : (
                                    <>
                                        <option value="individual">{isFinancialSacco ? 'Individual Member / Official' : isChurch ? 'Individual Member/Worker' : 'Individual User'}</option>
                                        {isSuperAdminView && <option value="institution">By Institution</option>}
                                        <option value="all_staff">{isFinancialSacco ? 'All SACCO Officials & Staff' : isChurch ? 'All Church Workers/Staff' : 'All Staff'}</option>
                                        {isFinancialSacco ? (
                                            <>
                                                <option value="all_students">All SACCO Members</option>
                                            </>
                                        ) : isRetailAgency ? (
                                            <>
                                                <option value="all_retail_agents">All Retail Agents</option>
                                                <option value="all_field_agents">All Field Agents</option>
                                                <option value="all_agents">All Agents (Retail + Field)</option>
                                                <option value="all_customers">All Customers</option>
                                                <option value="all_leads">Showroom Leads (Walk-ins)</option>
                                            </>
                                        ) : (
                                            <>
                                                <option value="all_students">{isChurch ? 'All Congregation Members' : 'All Students'}</option>
                                                <option value="grade">{isChurch ? 'By Age Group / Class' : 'By Grade / Class'}</option>
                                                <option value="department">{isChurch ? 'By Ministry/Committee' : 'By Department'}</option>
                                                <option value="course">{isChurch ? 'By Program/Group' : 'By Course'}</option>
                                                {isChurch && <option value="all_customers">All Visitors & Guests</option>}
                                            </>
                                        )}
                                        <option value="phone_contacts">📱 Import from Phone Address Book</option>
                                        <option value="csv_contacts">📁 Upload CSV / File Contacts</option>
                                    </>
                                )}
                            </select>
                        </div>

                        {renderSecondarySelector()}

                        <div className="pt-2 space-y-1">
                            <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                                Recipients: <span className="font-bold text-[var(--color-primary)]">{validRecipients.length}</span>
                            </p>
                            {validRecipients.length > 0 && (
                                <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest">
                                    Total Units Required: <span className="text-indigo-600 dark:text-indigo-400">{(validRecipients.length * smsInfo.count)?.toLocaleString()}</span>
                                </p>
                            )}
                        </div>

                        <div className="space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Message</label>
                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                    Tap a field or link below to insert at cursor
                                </span>
                            </div>

                            {/* Custom Merge Fields & Quick Links Toolbar */}
                            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60 space-y-2.5">
                                <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 mr-1">
                                        Insert Field:
                                    </span>
                                    {(isFinancialSacco
                                        ? [
                                            { label: '+ Member Name', tag: '{name}' },
                                            { label: '+ Phone', tag: '{phone}' },
                                            { label: '+ SACCO Name', tag: '{school}' },
                                        ]
                                        : moduleContext === 'retail'
                                            ? [
                                                { label: '+ Customer Name', tag: '{name}' },
                                                { label: '+ Phone', tag: '{phone}' },
                                                { label: '+ Store Name', tag: '{school}' },
                                            ]
                                            : [
                                                { label: '+ Adm No', tag: '{adm}' },
                                                { label: '+ Name', tag: '{name}' },
                                                { label: '+ Grade', tag: '{grade}' },
                                                { label: '+ Stream', tag: '{stream}' },
                                                { label: '+ Parent Name', tag: '{parent_name}' },
                                                { label: '+ Phone', tag: '{phone}' },
                                                { label: '+ School', tag: '{school}' },
                                            ]
                                    ).map(f => (
                                        <button
                                            key={f.tag}
                                            type="button"
                                            onClick={() => insertAtCursor(f.tag)}
                                            className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800/60 text-indigo-700 dark:text-indigo-300 text-[11px] font-bold hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors"
                                        >
                                            {f.label}
                                        </button>
                                    ))}
                                </div>

                                <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-200/70 dark:border-slate-700/50">
                                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 mr-1">
                                        {isFinancialSacco ? 'SACCO Templates:' : 'Insert Link:'}
                                    </span>
                                    {isFinancialSacco ? (
                                        <>
                                            <button
                                                type="button"
                                                onClick={() => setMessage(`Dear {name}, friendly reminder to remit your monthly savings contribution to {school}. Thank you for saving with us!`)}
                                                className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold hover:bg-emerald-100 transition-colors"
                                            >
                                                💰 Savings Reminder
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setMessage(`Dear {name}, your monthly loan installment with {school} is due. Please remit payment via M-Pesa/Bank to keep your loan account in good standing.`)}
                                                className="px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 text-[11px] font-bold hover:bg-amber-100 transition-colors"
                                            >
                                                📑 Loan Repayment Reminder
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setMessage(`Dear {name}, you are invited to the {school} Annual General Meeting (AGM). Your attendance and participation are highly valued.`)}
                                                className="px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 text-[11px] font-bold hover:bg-indigo-100 transition-colors"
                                            >
                                                🏛️ AGM Notice
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setMessage(`Dear {name}, annual dividends and interest on deposits from {school} have been declared and credited to your member account!`)}
                                                className="px-2.5 py-1 rounded-lg bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 text-teal-700 dark:text-teal-300 text-[11px] font-bold hover:bg-teal-100 transition-colors"
                                            >
                                                ✅ Dividend Notice
                                            </button>
                                        </>
                                    ) : moduleContext === 'retail' ? (
                                        <>
                                            {typeof window !== 'undefined' && currentInstitution && (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        const shopUrl = `${window.location.origin}/?shop=${(currentInstitution as any).slug || currentInstitution.id}`;
                                                        insertAtCursor(shopUrl);
                                                    }}
                                                    className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold hover:bg-emerald-100 transition-colors"
                                                >
                                                    🛍️ Online Shop Link
                                                </button>
                                            )}
                                            <button
                                                type="button"
                                                onClick={() => setMessage(`Hi {name}, ⚡ FLASH SALE is LIVE at {school}! Enjoy special seasonal discounts on top products today. Shop now or visit our store!`)}
                                                className="px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-[11px] font-bold hover:bg-rose-100 transition-colors"
                                            >
                                                ⚡ Flash Sale Promo
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setMessage(`Hi {name}, your order at {school} is ready for pickup/delivery! Thank you for shopping with us.`)}
                                                className="px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 text-[11px] font-bold hover:bg-indigo-100 transition-colors"
                                            >
                                                📦 Order Ready
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setMessage(`Hi {name}, 🆕 Fresh stock has just arrived at {school}! Visit us today or browse our online store before stock runs out.`)}
                                                className="px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 text-[11px] font-bold hover:bg-amber-100 transition-colors"
                                            >
                                                🆕 New Arrival
                                            </button>
                                        </>
                                    ) : (
                                        <>
                                            {transportPortalUrl && (
                                                <button
                                                    type="button"
                                                    onClick={() => insertAtCursor(transportPortalUrl)}
                                                    className="px-2.5 py-1 rounded-lg bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 text-sky-700 dark:text-sky-300 text-[11px] font-bold hover:bg-sky-100 transition-colors"
                                                    title={transportPortalUrl}
                                                >
                                                    🚌 Transport &amp; Verification Link
                                                </button>
                                            )}
                                            {portalHomeUrl && (
                                                <button
                                                    type="button"
                                                    onClick={() => insertAtCursor(portalHomeUrl)}
                                                    className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold hover:bg-emerald-100 transition-colors"
                                                    title={portalHomeUrl}
                                                >
                                                    🏫 School Portal Link
                                                </button>
                                            )}
                                        </>
                                    )}
                                    <button
                                        type="button"
                                        onClick={() => setShowCustomLinkInput(prev => !prev)}
                                        className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 text-[11px] font-bold hover:bg-slate-100 transition-colors"
                                    >
                                        🔗 Custom Link
                                    </button>
                                </div>

                                {showCustomLinkInput && (
                                    <div className="flex items-center gap-2 pt-1">
                                        <input
                                            type="url"
                                            value={customLinkUrl}
                                            onChange={e => setCustomLinkUrl(e.target.value)}
                                            placeholder="https://... (Paste custom link to insert)"
                                            className="form-input flex-1 text-xs font-mono py-1.5"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => {
                                                const trimmed = customLinkUrl.trim();
                                                if (!trimmed) return;
                                                insertAtCursor(trimmed);
                                                setCustomLinkUrl('');
                                                setShowCustomLinkInput(false);
                                            }}
                                            className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-black uppercase tracking-wider shrink-0"
                                        >
                                            Insert
                                        </button>
                                    </div>
                                )}
                            </div>

                            <textarea
                                ref={messageTextareaRef}
                                rows={5}
                                value={message}
                                onChange={e => setMessage(e.target.value)}
                                required
                                className="form-input mt-1"
                                placeholder={channel === 'whatsapp' ? "Type WhatsApp message (supports *bold*, _italics_, bullet points)..." : "Type your message here..."}
                            ></textarea>

                            {hasMergeTags && validRecipients.length > 0 && (
                                <div className="p-2.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/50 text-xs text-indigo-900 dark:text-indigo-200">
                                    <span className="font-black uppercase text-[10px] tracking-wider text-indigo-600 dark:text-indigo-400 mr-2">
                                        Preview ({validRecipients[0]?.name || 'First Recipient'}):
                                    </span>
                                    <span className="whitespace-pre-wrap">{resolveMessageForRecipient(message, validRecipients[0])}</span>
                                </div>
                            )}

                            <div className="mt-2 flex justify-between items-center text-xs text-slate-500 dark:text-slate-400">
                                <span>{smsInfo.isUnicode && "Unicode characters detected"}</span>
                                <span>
                                    {channel === 'whatsapp' ? `${message.length} characters (WhatsApp text)` : `${smsInfo.characters} / ${smsInfo.limit * smsInfo.count} (${smsInfo.count} SMS)`}
                                </span>
                            </div>
                        </div>

                        {(channel === 'whatsapp' || channel === 'both') && (
                            <div className="p-4 bg-emerald-50/50 dark:bg-emerald-950/20 rounded-2xl border border-emerald-100 dark:border-emerald-900/40 space-y-3">
                                <label className="block text-xs font-black uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                                    Attach Media Document / PDF (Optional)
                                </label>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                    <input
                                        type="url"
                                        value={waMediaUrl}
                                        onChange={e => setWaMediaUrl(e.target.value)}
                                        placeholder="https://... (Direct URL to PDF circular or report)"
                                        className="form-input text-xs font-mono"
                                    />
                                    <input
                                        type="text"
                                        value={waFileName}
                                        onChange={e => setWaFileName(e.target.value)}
                                        placeholder="File name (e.g. Term_Circular_2026.pdf)"
                                        className="form-input text-xs"
                                    />
                                </div>
                            </div>
                        )}

                        <div className="flex justify-end items-center gap-4">
                            {status.type !== 'idle' && (
                                <div className="flex items-center gap-3">
                                    <p className={`text-sm font-medium ${status.type === 'error' ? 'text-red-500' :
                                        status.type === 'success' ? 'text-green-600' :
                                            'text-slate-500'
                                        }`}>{status.message}</p>
                                    
                                    {status.type === 'error' && status.message.includes('Insufficient') && validRecipients.length > 0 && (
                                        <button 
                                            onClick={handleQueueToOutbox}
                                            className="text-xs font-black uppercase text-indigo-600 hover:text-indigo-800 border-b border-indigo-600"
                                        >
                                            Queue to Outbox
                                        </button>
                                    )}
                                </div>
                            )}
                            <button
                                onClick={handleSend}
                                disabled={status.type === 'sending' || validRecipients.length === 0}
                                className={`btn-primary ${
                                    channel === 'whatsapp'
                                        ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/20'
                                        : channel === 'both'
                                        ? 'bg-gradient-to-r from-indigo-600 to-emerald-600 hover:from-indigo-700 hover:to-emerald-700'
                                        : ''
                                }`}
                            >
                                {status.type === 'sending'
                                    ? 'Dispatching...'
                                    : channel === 'whatsapp'
                                    ? `Send WhatsApp (${validRecipients.length})`
                                    : channel === 'both'
                                    ? `Send Multi-Channel (${validRecipients.length})`
                                    : `Send SMS (${validRecipients.length})`}
                            </button>
                        </div>
                    </div>

                    <div className="w-full lg:w-72 flex-shrink-0">
                        <p className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2 text-center">Phone Preview</p>
                        <div className="relative mx-auto border-black dark:border-slate-600 bg-black border-[10px] rounded-[2.5rem] h-[450px] w-full max-w-[220px]">
                            <div className="h-[22px] w-[100px] bg-black dark:bg-slate-600 top-0 rounded-b-[1rem] left-1/2 -translate-x-1/2 absolute"></div>
                            <div className="h-[35px] w-[3px] bg-black dark:bg-slate-600 absolute -left-[13px] top-[60px] rounded-l-lg"></div>
                            <div className="h-[35px] w-[3px] bg-black dark:bg-slate-600 absolute -right-[13px] top-[120px] rounded-r-lg"></div>
                            <div className="rounded-[2rem] overflow-hidden w-full h-full bg-slate-50 dark:bg-slate-800">
                                <div className="p-4 space-y-2">
                                    <div className="flex justify-end">
                                        <div className="bg-blue-500 text-white p-2 rounded-lg max-w-[80%]">
                                            <p className="text-sm break-words">{message || "Your message will appear here..."}</p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            ) : activeTab === 'history' ? (
                <div className="mt-4">
                    {renderHistoryTab()}
                </div>
            ) : activeTab === 'outbox' ? (
                <div className="mt-4">
                    {renderOutboxTab()}
                </div>
            ) : activeTab === 'parent_inbox' ? (
                <div className="mt-4">
                    <StaffParentInbox
                        currentUser={currentUser}
                        institutionId={currentInstitution?.id || currentUser?.institutionId}
                        users={users}
                        courses={courses}
                        studentEnrollments={studentEnrollments}
                        onCountChange={setParentInboxCount}
                    />
                </div>
            ) : activeTab === 'parent_adoption' ? (
                <div className="mt-4">
                    <ParentPortalAdoptionMonitor
                        users={users}
                        courses={courses}
                        studentEnrollments={studentEnrollments}
                        currentInstitution={currentInstitution}
                        smsConfig={smsConfig}
                        onSendSms={onSendSms}
                        onRefreshData={onRefreshData}
                    />
                </div>
            ) : (
                <div className="mt-4">
                    {renderTransactionsTab()}
                </div>
            )}
            {isBuySMSModalOpen && (currentInstitution || currentUser?.role === 'super_admin') && (
                <BuySMSModal
                    isOpen={isBuySMSModalOpen}
                    onClose={() => setIsBuySMSModalOpen(false)}
                    onPurchaseComplete={async (purchasedUnits, newBalance) => {
                        // Immediately update local balance for instant UI feedback
                        if (newBalance !== undefined) {
                            setLocalSmsBalance(newBalance);
                            if (onSmsBalanceChange) onSmsBalanceChange(newBalance);
                        } else {
                            setLocalSmsBalance(prev => (prev ?? 0) + purchasedUnits);
                            if (onSmsBalanceChange) onSmsBalanceChange((localSmsBalance ?? 0) + purchasedUnits);
                        }
                        // Then fetch authoritative data from backend
                        if (onRefreshData) {
                            await onRefreshData();
                        }
                    }}
                    mpesaConfig={mpesaConfig}
                    airtelMoneyConfig={currentInstitution?.airtelMoneyConfig || companyDetails?.airtelMoneyConfig}
                    intasendConfig={currentInstitution?.intasendConfig || companyDetails?.intasendConfig}
                    ncbaConfig={(currentInstitution?.ncbaConfig && (currentInstitution.ncbaConfig.username || currentInstitution.ncbaConfig.clientId || (currentInstitution.ncbaConfig as any).openBankingUserId) && (currentInstitution.ncbaConfig.clientSecret || currentInstitution.ncbaConfig.password || (currentInstitution.ncbaConfig as any).openBankingPassword)) ? currentInstitution.ncbaConfig : companyDetails?.ncbaConfig}
                    institutionId={currentInstitution?.id || 'SYSTEM'}
                    institutionCode={currentInstitution?.institutionCode || 'SYSTEM'}
                    institutionName={currentInstitution?.name || 'Education AI Portal'}
                    smsUnitPrice={currentInstitution?.customSmsPrice || (currentInstitution as any)?.custom_sms_price || (smsConfig as any)?.smsUnitPrice || (smsConfig as any)?.sms_unit_price || companyDetails?.smsConfig?.smsUnitPrice || (companyDetails?.smsConfig as any)?.sms_unit_price || (companyDetails as any)?.smsUnitPrice || (companyDetails as any)?.sms_unit_price || 2}
                    minSmsUnits={(smsConfig as any)?.minSmsUnits || 0}
                    requesterId={currentUser?.id}
                />
            )}
            {selectedTransactionForReceipt && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-fade-in">
                    <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-2xl w-full max-w-md overflow-hidden animate-scale-in">
                        {/* Printable Area Wrapper */}
                        <div id="sms-receipt-print-area" className="p-8 space-y-6">
                            {/* Header */}
                            <div className="text-center space-y-2 pb-6 border-b border-dashed border-slate-200 dark:border-slate-800">
                                <div className="inline-flex p-3.5 bg-indigo-600/10 dark:bg-indigo-400/10 text-indigo-600 dark:text-indigo-400 rounded-3xl">
                                    <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                </div>
                                <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-wider">SMS Topup Receipt</h3>
                                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">{currentInstitution?.name || 'Education AI Portal'}</p>
                            </div>

                            {/* Details */}
                            <div className="space-y-4 text-xs">
                                <div className="flex justify-between items-center py-2 border-b border-slate-50 dark:border-slate-800/50">
                                    <span className="font-bold text-slate-400 uppercase text-[9px] tracking-wider">Receipt Reference</span>
                                    <span className="font-mono font-bold text-slate-800 dark:text-slate-200">{selectedTransactionForReceipt.transactionId || selectedTransactionForReceipt.id}</span>
                                </div>
                                <div className="flex justify-between items-center py-2 border-b border-slate-50 dark:border-slate-800/50">
                                    <span className="font-bold text-slate-400 uppercase text-[9px] tracking-wider">Date & Time</span>
                                    <span className="font-bold text-slate-800 dark:text-slate-200">{new Date(selectedTransactionForReceipt.timestamp).toLocaleString()}</span>
                                </div>
                                <div className="flex justify-between items-center py-2 border-b border-slate-50 dark:border-slate-800/50">
                                    <span className="font-bold text-slate-400 uppercase text-[9px] tracking-wider">Payment Provider</span>
                                    <span className="font-bold text-slate-850 dark:text-slate-150 uppercase text-[10px]">{selectedTransactionForReceipt.provider}</span>
                                </div>
                                <div className="flex justify-between items-center py-2 border-b border-slate-50 dark:border-slate-800/50">
                                    <span className="font-bold text-slate-400 uppercase text-[9px] tracking-wider">SMS Units Purchased</span>
                                    <span className="font-extrabold text-indigo-600 dark:text-indigo-400 text-sm">
                                        {selectedTransactionForReceipt.metadata?.units || Math.round(selectedTransactionForReceipt.amount / (currentInstitution?.customSmsPrice || (currentInstitution as any)?.custom_sms_price || (smsConfig as any)?.smsUnitPrice || (smsConfig as any)?.sms_unit_price || companyDetails?.smsConfig?.smsUnitPrice || (companyDetails?.smsConfig as any)?.sms_unit_price || (companyDetails as any)?.smsUnitPrice || (companyDetails as any)?.sms_unit_price || 2))} Units
                                    </span>
                                </div>
                                <div className="flex justify-between items-center py-3 bg-slate-50 dark:bg-slate-900/50 px-4 rounded-2xl">
                                    <span className="font-black text-slate-400 uppercase text-[9px] tracking-wider">Amount Paid</span>
                                    <span className="font-black text-slate-900 dark:text-white text-base">KES {selectedTransactionForReceipt.amount?.toLocaleString()}</span>
                                </div>
                                <div className="flex justify-between items-center py-2">
                                    <span className="font-bold text-slate-400 uppercase text-[9px] tracking-wider">Status</span>
                                    <span className="px-2 py-0.5 bg-green-50 dark:bg-green-950/30 text-green-700 dark:text-green-400 rounded-full text-[9px] font-black uppercase tracking-wider">{selectedTransactionForReceipt.status}</span>
                                </div>
                            </div>

                            {/* Footer note */}
                            <div className="text-center text-[9px] text-slate-400 font-bold uppercase tracking-widest pt-4 border-t border-slate-100 dark:border-slate-800">
                                Thank you for your purchase!
                            </div>
                        </div>

                        {/* Action buttons */}
                        <div className="flex gap-4 p-6 bg-slate-50 dark:bg-slate-900/60 border-t border-slate-100 dark:border-slate-800">
                            <button
                                onClick={() => {
                                    const printContent = document.getElementById('sms-receipt-print-area')?.innerHTML;
                                    const originalContent = document.body.innerHTML;
                                    if (printContent) {
                                        document.body.innerHTML = `
                                            <div style="font-family: sans-serif; display: flex; justify-content: center; align-items: center; min-height: 100vh; padding: 2rem;">
                                                <div style="width: 100%; max-width: 400px; border: 1px solid #e2e8f0; padding: 2rem; border-radius: 1.5rem;">
                                                    ${printContent}
                                                </div>
                                            </div>
                                        `;
                                        window.print();
                                        document.body.innerHTML = originalContent;
                                        window.location.reload(); // Reload to restore React state cleanly
                                    }
                                }}
                                className="flex-1 py-3.5 bg-slate-900 hover:bg-black dark:bg-slate-800 dark:hover:bg-slate-750 text-white rounded-full text-[10px] font-black uppercase tracking-widest transition-all text-center shadow-md"
                            >
                                Print Receipt
                            </button>
                            <button
                                onClick={() => setSelectedTransactionForReceipt(null)}
                                className="flex-1 py-3.5 bg-white hover:bg-slate-100 dark:bg-slate-850 dark:hover:bg-slate-750 text-slate-900 dark:text-white rounded-full text-[10px] font-black uppercase tracking-widest border border-slate-200 dark:border-slate-700 transition-all text-center"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
            <style>{`
                .form-input, .form-select { display: block; width: 100%; border-radius: 0.375rem; border: 1px solid #d1d5db; padding: 0.5rem 0.75rem; background-color: white; }
                .dark .form-input, .dark .form-select { border-color: #4b5563; background-color: #374151; color: white; }
                .form-select { appearance: none; background-image: url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%236b7280' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='M6 8l4 4 4-4'/%3e%3c/svg%3e"); background-position: right 0.5rem center; background-repeat: no-repeat; background-size: 1.5em 1.5em; padding-right: 2.5rem; }
                .btn-primary { padding: 0.5rem 1rem; background-color: var(--color-primary); color: white; border-radius: 0.375rem; font-weight: 500; border: none; cursor: pointer; }
                .btn-primary:hover:not(:disabled) { filter: brightness(0.9); }
                .btn-primary:disabled { opacity: 0.5; cursor: not-allowed; }
            `}</style>
        </div>
    );
};
