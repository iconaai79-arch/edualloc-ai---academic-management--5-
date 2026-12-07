
import React, { useState, useMemo } from 'react';
import type { Subject, User, Room, TimetableEntry, AcademicYear, Semester, TimetableSettings, Course } from '../types';
import { analyzeTimetableSpreadsheet } from '../services/geminiService';
import { SparklesIcon } from './icons/SparklesIcon';
import { XIcon } from './icons/XIcon';

import { minutesToTime, timeToMinutes } from '../utils/timeUtils';

import * as XLSX from 'xlsx';

interface TimetableImporterProps {
    isOpen: boolean;
    onClose: () => void;
    subjects: Subject[];
    lecturers: User[];
    rooms: Room[];
    courses: Course[];
    onImport: (entries: Omit<TimetableEntry, 'id' | 'institutionId' | 'academicYearId' | 'semesterId'>[]) => void;
    academicYearId: string;
    semesterId: string;
    timetableSettings: TimetableSettings;
    aiModelTier?: string;
}

type ImportStep = 'upload' | 'mapping' | 'xml_mapping' | 'preview' | 'importing' | 'error';
type MappingField = 'day' | 'startTime' | 'endTime' | 'subjectCode' | 'lecturerName' | 'roomName';
const ALL_MAPPING_FIELDS: MappingField[] = ['day', 'startTime', 'endTime', 'subjectCode', 'lecturerName', 'roomName'];
const MANDATORY_FIELDS: MappingField[] = ['startTime', 'subjectCode', 'lecturerName', 'roomName'];

interface AscXmlParsed {
    periods: Record<string, { startTime: string; endTime: string }>;
    dayLabels: string[];
    subjects: Array<{ id: string; name: string; short: string }>;
    teachers: Array<{ id: string; name: string; short: string }>;
    classes: Array<{ id: string; name: string; short: string }>;
    classrooms: Array<{ id: string; name: string; short: string }>;
    lessons: Record<string, { id: string; subjectId: string; classIds: string[]; teacherIds: string[]; classroomIds: string[] }>;
    cards: Array<{ lessonId: string; period: string; days: string; classroomIds: string[] }>;
}

const padTime = (raw: string): string => {
    const m = String(raw || '').match(/(\d{1,2}):(\d{2})/);
    return m ? `${m[1].padStart(2, '0')}:${m[2]}` : raw;
};

const normalizeToken = (s: string) =>
    String(s || '')
        .toLowerCase()
        .replace(/\b(mr|mrs|ms|miss|dr|prof|tr|sir|madam)\b\.?/g, '')
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();


export const TimetableImporter: React.FC<TimetableImporterProps> = ({ isOpen, onClose, subjects, lecturers, rooms, courses, onImport, academicYearId, semesterId, timetableSettings, aiModelTier }) => {
    const [step, setStep] = useState<ImportStep>('upload');
    const [file, setFile] = useState<File | null>(null);
    const [fileHeaders, setFileHeaders] = useState<string[]>([]);
    const [aiMapping, setAiMapping] = useState<Record<MappingField, string | null> | null>(null);
    const [userMapping, setUserMapping] = useState<Record<MappingField, string> | null>(null);
    const [parsedData, setParsedData] = useState<{ valid: any[], invalid: { row: any, error: string }[] } | null>(null);
    const [errorMessage, setErrorMessage] = useState<string>('');
    const [rawData, setRawData] = useState<any[]>([]);
    const [ascXml, setAscXml] = useState<AscXmlParsed | null>(null);
    const [xmlTeacherMap, setXmlTeacherMap] = useState<Record<string, string>>({});
    const [xmlSubjectMap, setXmlSubjectMap] = useState<Record<string, string>>({});
    const [xmlClassMap, setXmlClassMap] = useState<Record<string, string>>({});
    const [xmlRoomMap, setXmlRoomMap] = useState<Record<string, string>>({});
    const [defaultXmlRoomId, setDefaultXmlRoomId] = useState<string>(() => rooms[0]?.id || '');
    const [xmlMapTab, setXmlMapTab] = useState<'teachers' | 'subjects' | 'classes'>('teachers');

    const subjectMap = useMemo(() => new Map(subjects.map(s => [s.code.toLowerCase(), s.id])), [subjects]);
    const lecturerMap = useMemo(() => new Map(lecturers.map(l => [l.name.toLowerCase(), l.id])), [lecturers]);
    const roomMap = useMemo(() => new Map(rooms.map(r => [r.name.toLowerCase(), r.id])), [rooms]);

    const courseLevelOptions = useMemo(() => {
        const opts: Array<{ key: string; label: string; courseId: string; levelId: string }> = [];
        courses.forEach(c => {
            if (Array.isArray(c.levels) && c.levels.length > 0) {
                c.levels.forEach(l => {
                    opts.push({
                        key: `${c.id}::${l.id}`,
                        label: `${c.name} — ${l.name}`,
                        courseId: c.id,
                        levelId: l.id,
                    });
                });
            } else {
                opts.push({ key: `${c.id}::`, label: c.name, courseId: c.id, levelId: '' });
            }
        });
        return opts;
    }, [courses]);

    const parseAscXmlFile = (xmlText: string) => {
        const doc = new DOMParser().parseFromString(xmlText, 'text/xml');
        if (doc.querySelector('parsererror')) {
            throw new Error('Invalid XML file. Please export using aSc TimeTables -> Export -> aSc TimeTables XML.');
        }

        const periods: AscXmlParsed['periods'] = {};
        doc.querySelectorAll('periods > period').forEach(el => {
            const p = el.getAttribute('period') || el.getAttribute('short') || el.getAttribute('name') || '';
            const st = padTime(el.getAttribute('starttime') || '');
            const et = padTime(el.getAttribute('endtime') || '');
            if (p && st && et) periods[p] = { startTime: st, endTime: et };
        });

        const dayLabels: string[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
        doc.querySelectorAll('daysdefs > daysdef').forEach(el => {
            const days = el.getAttribute('days') || '';
            const name = el.getAttribute('name') || '';
            if (/^0*10*$/.test(days) && name) {
                const idx = days.indexOf('1');
                if (idx >= 0) dayLabels[idx] = name;
            }
        });

        const xmlSubjects = Array.from(doc.querySelectorAll('subjects > subject')).map(el => ({
            id: el.getAttribute('id') || '',
            name: el.getAttribute('name') || '',
            short: el.getAttribute('short') || '',
        })).filter(x => x.id);

        const xmlTeachers = Array.from(doc.querySelectorAll('teachers > teacher')).map(el => ({
            id: el.getAttribute('id') || '',
            name: el.getAttribute('name') || `${el.getAttribute('firstname') || ''} ${el.getAttribute('lastname') || ''}`.trim(),
            short: el.getAttribute('short') || '',
        })).filter(x => x.id);

        const xmlClasses = Array.from(doc.querySelectorAll('classes > class')).map(el => ({
            id: el.getAttribute('id') || '',
            name: el.getAttribute('name') || '',
            short: el.getAttribute('short') || '',
        })).filter(x => x.id);

        const xmlClassrooms = Array.from(doc.querySelectorAll('classrooms > classroom')).map(el => ({
            id: el.getAttribute('id') || '',
            name: el.getAttribute('name') || '',
            short: el.getAttribute('short') || '',
        })).filter(x => x.id);

        const lessons: AscXmlParsed['lessons'] = {};
        doc.querySelectorAll('lessons > lesson').forEach(el => {
            const id = el.getAttribute('id') || '';
            if (!id) return;
            lessons[id] = {
                id,
                subjectId: el.getAttribute('subjectid') || '',
                classIds: (el.getAttribute('classids') || '').split(',').map(s => s.trim()).filter(Boolean),
                teacherIds: (el.getAttribute('teacherids') || '').split(',').map(s => s.trim()).filter(Boolean),
                classroomIds: (el.getAttribute('classroomids') || '').split(',').map(s => s.trim()).filter(Boolean),
            };
        });

        const cards: AscXmlParsed['cards'] = Array.from(doc.querySelectorAll('cards > card')).map(el => ({
            lessonId: el.getAttribute('lessonid') || '',
            period: el.getAttribute('period') || '',
            days: el.getAttribute('days') || '',
            classroomIds: (el.getAttribute('classroomids') || '').split(',').map(s => s.trim()).filter(Boolean),
        })).filter(c => c.lessonId);

        if (cards.length === 0) {
            throw new Error('No <card> entries found in this aSc XML file.');
        }

        // Auto-match teachers by normalized name / surname token
        const tMap: Record<string, string> = {};
        xmlTeachers.forEach(xt => {
            const normX = normalizeToken(xt.name);
            const tokensX = normX.split(' ').filter(t => t.length >= 3);
            const exact = lecturers.find(l => normalizeToken(l.name) === normX);
            if (exact) {
                tMap[xt.id] = exact.id;
                return;
            }
            const fuzzy = lecturers.find(l => {
                const normL = normalizeToken(l.name);
                return tokensX.some(tok => normL.includes(tok));
            });
            if (fuzzy) tMap[xt.id] = fuzzy.id;
        });

        // Auto-match subjects by code or name
        const sMap: Record<string, string> = {};
        xmlSubjects.forEach(xs => {
            const codeLow = xs.short.toLowerCase().trim();
            const nameLow = xs.name.toLowerCase().trim();
            const match = subjects.find(
                s => s.code.toLowerCase().trim() === codeLow || s.name.toLowerCase().trim() === nameLow
            );
            if (match) sMap[xs.id] = match.id;
        });

        // Auto-match classes to Course / Level
        const cMap: Record<string, string> = {};
        xmlClasses.forEach(xc => {
            const nLow = xc.name.toLowerCase().trim();
            const sLow = xc.short.toLowerCase().trim();
            const match = courseLevelOptions.find(opt => {
                const lLow = opt.label.toLowerCase();
                return lLow.includes(nLow) || (sLow && lLow.includes(sLow));
            });
            if (match) cMap[xc.id] = match.key;
            else if (courseLevelOptions.length === 1) cMap[xc.id] = courseLevelOptions[0].key;
        });

        // Auto-match rooms
        const rMap: Record<string, string> = {};
        xmlClassrooms.forEach(xr => {
            const nLow = xr.name.toLowerCase().trim();
            const sLow = xr.short.toLowerCase().trim();
            const match = rooms.find(
                r => r.name.toLowerCase().trim() === nLow || (sLow && r.name.toLowerCase().includes(sLow))
            );
            if (match) rMap[xr.id] = match.id;
        });

        setAscXml({ periods, dayLabels, subjects: xmlSubjects, teachers: xmlTeachers, classes: xmlClasses, classrooms: xmlClassrooms, lessons, cards });
        setXmlTeacherMap(tMap);
        setXmlSubjectMap(sMap);
        setXmlClassMap(cMap);
        setXmlRoomMap(rMap);
        if (!defaultXmlRoomId && rooms[0]?.id) setDefaultXmlRoomId(rooms[0].id);
        setXmlMapTab('teachers');
        setStep('xml_mapping');
    };

    const handleFileSelect = (selectedFile: File) => {
        if (!selectedFile) return;
        setFile(selectedFile);
        setStep('importing');
        setErrorMessage('');

        if (selectedFile.name.toLowerCase().endsWith('.xml')) {
            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    parseAscXmlFile(String(e.target?.result || ''));
                } catch (error: any) {
                    setErrorMessage(error.message || 'Failed to parse aSc XML file.');
                    setStep('error');
                }
            };
            reader.readAsText(selectedFile);
            return;
        }

        const reader = new FileReader();
        reader.onload = async (e) => {
            try {
                const data = new Uint8Array(e.target?.result as ArrayBuffer);
                const workbook = XLSX.read(data, { type: 'array' });
                const sheetName = workbook.SheetNames[0];
                const worksheet = workbook.Sheets[sheetName];
                const json: any[] = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

                if (json.length < 1) throw new Error("Spreadsheet is empty.");

                const headers = json[0].filter((h: any) => h != null && h !== '');
                setFileHeaders(headers);

                const jsonData = XLSX.utils.sheet_to_json(worksheet);
                setRawData(jsonData);

                const mapping = await analyzeTimetableSpreadsheet(headers);
                setAiMapping(mapping as Record<MappingField, string | null>);
                setUserMapping(mapping as Record<MappingField, string>);
                setStep('mapping');
            } catch (error: any) {
                setErrorMessage(error.message || 'Failed to process spreadsheet.');
                setStep('error');
            }
        };
        reader.readAsArrayBuffer(selectedFile);
    };

    const handleMappingChange = (field: MappingField, value: string) => {
        setUserMapping(prev => ({ ...prev!, [field]: value }));
    };

    const handleConfirmXmlMapping = () => {
        if (!ascXml) return;
        const validEntries: Omit<TimetableEntry, 'id' | 'institutionId' | 'academicYearId' | 'semesterId'>[] = [];
        const invalidRows: { row: any; error: string }[] = [];

        ascXml.cards.forEach((card, idx) => {
            const lesson = ascXml.lessons[card.lessonId];
            if (!lesson) {
                invalidRows.push({ row: { rowIndex: idx + 1 }, error: `Lesson ${card.lessonId} not found.` });
                return;
            }
            const periodInfo = ascXml.periods[card.period];
            if (!periodInfo) {
                invalidRows.push({ row: { rowIndex: idx + 1 }, error: `Period "${card.period}" not defined.` });
                return;
            }

            const subjectId = xmlSubjectMap[lesson.subjectId];
            if (!subjectId) {
                const xs = ascXml.subjects.find(s => s.id === lesson.subjectId);
                invalidRows.push({ row: { rowIndex: idx + 1 }, error: `Subject "${xs?.name || lesson.subjectId}" is not linked.` });
                return;
            }

            const roomIds = card.classroomIds.length > 0 ? card.classroomIds : lesson.classroomIds;
            const resolvedRoomId = (roomIds[0] && xmlRoomMap[roomIds[0]]) || defaultXmlRoomId || rooms[0]?.id || '';
            if (!resolvedRoomId) {
                invalidRows.push({ row: { rowIndex: idx + 1 }, error: 'No room linked or default room selected.' });
                return;
            }

            const activeDays: string[] = [];
            for (let i = 0; i < card.days.length; i++) {
                if (card.days[i] === '1') {
                    activeDays.push(ascXml.dayLabels[i] || `Day ${i + 1}`);
                }
            }
            if (activeDays.length === 0) {
                invalidRows.push({ row: { rowIndex: idx + 1 }, error: 'Card has no active day bit.' });
                return;
            }

            const linkedTeachers = lesson.teacherIds.map(tid => ({
                tid,
                lecturerId: xmlTeacherMap[tid],
            }));
            const validTeachers = linkedTeachers.filter(x => Boolean(x.lecturerId));
            if (validTeachers.length === 0) {
                const names = lesson.teacherIds
                    .map(tid => ascXml.teachers.find(t => t.id === tid)?.name || tid)
                    .join(', ');
                invalidRows.push({ row: { rowIndex: idx + 1 }, error: `Teacher(s) "${names}" not linked to existing staff.` });
                return;
            }

            const classList = lesson.classIds.length > 0 ? lesson.classIds : [''];
            let pushedForCard = false;

            classList.forEach(cid => {
                const mappedClassKey = cid ? xmlClassMap[cid] : '';
                let courseId = '';
                let courseLevelId = '';
                if (mappedClassKey) {
                    const [cId, lId] = mappedClassKey.split('::');
                    courseId = cId || '';
                    courseLevelId = lId || '';
                } else {
                    for (const course of courses) {
                        const level = course.levels.find(l => l.subjectIds.includes(subjectId));
                        if (level) {
                            courseId = course.id;
                            courseLevelId = level.id;
                            break;
                        }
                    }
                }
                if (!courseId) return;

                activeDays.forEach(day => {
                    validTeachers.forEach(({ lecturerId }) => {
                        pushedForCard = true;
                        validEntries.push({
                            day,
                            startTime: periodInfo.startTime,
                            endTime: periodInfo.endTime,
                            subjectId,
                            lecturerId,
                            roomId: resolvedRoomId,
                            courseId,
                            courseLevelId,
                            start_time: periodInfo.startTime,
                            end_time: periodInfo.endTime,
                            subject_id: subjectId,
                            lecturer_id: lecturerId,
                            room_id: resolvedRoomId,
                            course_id: courseId,
                            course_level_id: courseLevelId,
                        });
                    });
                });
            });

            if (!pushedForCard) {
                invalidRows.push({ row: { rowIndex: idx + 1 }, error: 'Class/Course is not linked.' });
            }
        });

        setParsedData({ valid: validEntries, invalid: invalidRows });
        setStep('preview');
    };

    const handleConfirmMapping = () => {
        if (!userMapping) return;
        setStep('importing');

        const validEntries: Omit<TimetableEntry, 'id' | 'institutionId' | 'academicYearId' | 'semesterId'>[] = [];
        const invalidRows: { row: any, error: string }[] = [];

        rawData.forEach((row, index) => {
            try {
                // --- Extract common data first ---
                const subjectCode = userMapping.subjectCode ? row[userMapping.subjectCode] : null;
                const lecturerName = userMapping.lecturerName ? row[userMapping.lecturerName] : null;
                const roomName = userMapping.roomName ? row[userMapping.roomName] : null;
                const startTimeValue = userMapping.startTime ? row[userMapping.startTime] : null;

                if (!subjectCode || !lecturerName || !roomName || !startTimeValue) {
                    throw new Error("Missing required fields: Start Time, Subject Code, Lecturer Name, or Room Name.");
                }

                const startTime = formatTime(startTimeValue);
                if (!startTime) {
                    throw new Error("Invalid Start Time format.");
                }

                const subjectId = subjectMap.get(String(subjectCode).toLowerCase().trim());
                if (!subjectId) throw new Error(`Subject with code "${subjectCode}" not found.`);

                const lecturerId = lecturerMap.get(String(lecturerName).toLowerCase().trim());
                if (!lecturerId) throw new Error(`Lecturer with name "${lecturerName}" not found.`);

                const roomId = roomMap.get(String(roomName).toLowerCase().trim());
                if (!roomId) throw new Error(`Room with name "${roomName}" not found.`);

                let endTime;
                const mappedEndTime = userMapping.endTime ? row[userMapping.endTime] : null;

                if (mappedEndTime) {
                    endTime = formatTime(mappedEndTime);
                } else {
                    const subject = subjects.find(s => s.id === subjectId);
                    // Assume single period if not specified.
                    const duration = timetableSettings.periodLengthMinutes;

                    if (!duration) {
                        throw new Error(`Cannot calculate end time for subject "${subjectCode}" as no default period length is set.`);
                    }

                    const startTimeMinutes = timeToMinutes(startTime);
                    endTime = minutesToTime(startTimeMinutes + duration);
                }

                if (!endTime) throw new Error("Could not determine End Time.");

                // --- Find Course and Level association ---
                let courseId = '';
                let courseLevelId = '';

                // Try to find which course/level this subject belongs to
                for (const course of courses) {
                    const level = course.levels.find(l => l.subjectIds.includes(subjectId));
                    if (level) {
                        courseId = course.id;
                        courseLevelId = level.id;
                        break;
                    }
                }

                if (!courseId || !courseLevelId) {
                    throw new Error(`Could not find course/level association for subject "${subjectCode}". Ensure the subject is linked to a course level in Settings.`);
                }

                // --- Handle day logic ---
                const dayValue = userMapping.day ? row[userMapping.day] : null;

                if (dayValue) {
                    // Day is specified, create single entry
                    const dayString = String(dayValue).trim();
                    if (!dayString) throw new Error("Day column has an empty value.");
                    /* FIXED: Added required properties to match TimetableEntry type */
                    validEntries.push({
                        day: dayString,
                        startTime,
                        endTime,
                        subjectId,
                        lecturerId,
                        roomId,
                        courseId,
                        courseLevelId,
                        start_time: startTime,
                        end_time: endTime,
                        subject_id: subjectId,
                        lecturer_id: lecturerId,
                        room_id: roomId,
                        course_id: courseId,
                        course_level_id: courseLevelId
                    });
                } else {
                    // Day is not specified, create entry for each operating day
                    timetableSettings.operatingDays.forEach(dayOfWeek => {
                        /* FIXED: Added required properties to match TimetableEntry type */
                        validEntries.push({
                            day: dayOfWeek,
                            startTime,
                            endTime,
                            subjectId,
                            lecturerId,
                            roomId,
                            courseId,
                            courseLevelId,
                            start_time: startTime,
                            end_time: endTime,
                            subject_id: subjectId,
                            lecturer_id: lecturerId,
                            room_id: roomId,
                            course_id: courseId,
                            course_level_id: courseLevelId
                        });
                    });
                }

            } catch (e: any) {
                invalidRows.push({ row: { ...row, rowIndex: index + 2 }, error: e.message });
            }
        });

        setParsedData({ valid: validEntries, invalid: invalidRows });
        setStep('preview');
    };

    const formatTime = (time: any): string => {
        if (typeof time === 'number' && time > 0 && time < 1) { // Excel time format
            const excelEpoch = new Date(1899, 11, 30);
            const date = new Date(excelEpoch.getTime() + time * 24 * 60 * 60 * 1000);
            return date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });
        }
        if (typeof time === 'string') {
            const match = time.match(/(\d{1,2}):(\d{2})/);
            if (match) {
                return `${match[1].padStart(2, '0')}:${match[2]}`;
            }
        }
        if (time instanceof Date) {
            return time.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });
        }
        throw new Error(`Invalid time format: "${time}"`);
    };

    const handleFinalImport = () => {
        if (parsedData?.valid) {
            onImport(parsedData.valid);
            onClose();
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black bg-opacity-60 z-50 flex items-center justify-center p-4">
            <div className="bg-white dark:bg-slate-800 rounded-lg shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col" onClick={e => e.stopPropagation()}>
                <div className="p-4 border-b border-slate-200 dark:border-slate-700 flex justify-between items-center">
                    <h3 className="text-xl font-bold">Smart Timetable Importer</h3>
                    <button onClick={onClose} className="p-1 rounded-full hover:bg-slate-200 dark:hover:bg-slate-700"><XIcon className="w-6 h-6" /></button>
                </div>

                <div className="p-6 flex-grow overflow-y-auto">
                    {step === 'upload' && (
                        <div>
                            <div className="text-center p-8 border-2 border-dashed border-slate-300 dark:border-slate-600 rounded-lg">
                                <h4 className="mt-4 text-lg font-semibold">Upload Timetable File</h4>
                                <p className="mt-2 text-sm text-slate-500">Select an aSc XML (<strong>.xml</strong>) or Excel (<strong>.xlsx, .xls</strong>) file to begin.</p>
                                <input type="file" onChange={e => handleFileSelect(e.target.files![0])} accept=".xlsx, .xls, .xml" className="mt-6 file-input" />
                            </div>
                            <div className="mt-6 bg-blue-50 dark:bg-blue-900/50 p-4 rounded-lg text-left">
                                <h5 className="font-semibold text-blue-800 dark:text-blue-200">Using aSc Timetables? (.roz files)</h5>
                                <p className="mt-1 text-sm text-blue-700 dark:text-blue-300">
                                    Export your timetable as <strong>aSc XML</strong> (recommended — lets you link existing teachers, subjects &amp; classes) or Excel:
                                </p>
                                <ol className="mt-2 list-decimal list-inside text-sm text-blue-700 dark:text-blue-300 space-y-1">
                                    <li>Open your <strong>.roz</strong> file in the aSc Timetables application.</li>
                                    <li>Go to <strong>File &rarr; Export &rarr; aSc TimeTables XML</strong> (or <strong>Timetable to Excel</strong>).</li>
                                    <li>Upload that exported <strong>.xml</strong> or <strong>.xlsx</strong> file here.</li>
                                </ol>
                            </div>
                        </div>
                    )}
                    {step === 'importing' && (
                        <div className="text-center p-10"><div className="w-12 h-12 border-4 border-[var(--color-primary)] border-t-transparent rounded-full animate-spin mx-auto mb-4"></div><h4 className="text-lg font-semibold">Analyzing Spreadsheet...</h4><p className="text-sm text-slate-500">AI is mapping your columns. This might take a moment.</p></div>
                    )}
                    {step === 'error' && (
                        <div className="text-center p-10 bg-red-50 dark:bg-red-900/50 rounded-lg"><h4 className="text-lg font-semibold text-red-700 dark:text-red-300">An Error Occurred</h4><p className="text-sm text-red-600 dark:text-red-400 mt-2">{errorMessage}</p><button onClick={() => setStep('upload')} className="mt-6 btn-secondary">Try Again</button></div>
                    )}
                    {step === 'xml_mapping' && ascXml && (
                        <div className="space-y-5">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div>
                                    <h4 className="font-semibold text-lg flex items-center gap-2">
                                        <SparklesIcon className="w-5 h-5 text-teal-500" />
                                        Link aSc XML Data to Existing Records
                                    </h4>
                                    <p className="text-xs text-slate-500">
                                        {ascXml.cards.length} cards • {Object.keys(ascXml.lessons).length} lessons • {ascXml.teachers.length} teachers • {ascXml.subjects.length} subjects • {ascXml.classes.length} classes
                                    </p>
                                </div>
                                <div className="flex gap-1 bg-slate-100 dark:bg-slate-700 p-1 rounded-lg text-xs font-semibold">
                                    <button
                                        type="button"
                                        onClick={() => setXmlMapTab('teachers')}
                                        className={`px-3 py-1.5 rounded-md ${xmlMapTab === 'teachers' ? 'bg-white dark:bg-slate-900 shadow text-[var(--color-primary)]' : 'text-slate-600 dark:text-slate-300'}`}
                                    >
                                        Teachers ({Object.keys(xmlTeacherMap).filter(k => xmlTeacherMap[k]).length}/{ascXml.teachers.length})
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setXmlMapTab('subjects')}
                                        className={`px-3 py-1.5 rounded-md ${xmlMapTab === 'subjects' ? 'bg-white dark:bg-slate-900 shadow text-[var(--color-primary)]' : 'text-slate-600 dark:text-slate-300'}`}
                                    >
                                        Subjects ({Object.keys(xmlSubjectMap).filter(k => xmlSubjectMap[k]).length}/{ascXml.subjects.length})
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setXmlMapTab('classes')}
                                        className={`px-3 py-1.5 rounded-md ${xmlMapTab === 'classes' ? 'bg-white dark:bg-slate-900 shadow text-[var(--color-primary)]' : 'text-slate-600 dark:text-slate-300'}`}
                                    >
                                        Classes &amp; Rooms
                                    </button>
                                </div>
                            </div>

                            {xmlMapTab === 'teachers' && (
                                <div className="border dark:border-slate-700 rounded-lg divide-y dark:divide-slate-700 max-h-80 overflow-y-auto">
                                    {ascXml.teachers.map(xt => (
                                        <div key={xt.id} className="p-3 grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                                            <div>
                                                <p className="font-semibold text-sm">{xt.name}</p>
                                                <p className="text-xs text-slate-500">aSc Code: {xt.short || '—'}</p>
                                            </div>
                                            <select
                                                value={xmlTeacherMap[xt.id] || ''}
                                                onChange={e => setXmlTeacherMap(prev => ({ ...prev, [xt.id]: e.target.value }))}
                                                className="form-select text-sm"
                                            >
                                                <option value="">-- Skip / Not Linked --</option>
                                                {lecturers.map(l => (
                                                    <option key={l.id} value={l.id}>{l.name} ({l.role})</option>
                                                ))}
                                            </select>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {xmlMapTab === 'subjects' && (
                                <div className="border dark:border-slate-700 rounded-lg divide-y dark:divide-slate-700 max-h-80 overflow-y-auto">
                                    {ascXml.subjects.map(xs => (
                                        <div key={xs.id} className="p-3 grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                                            <div>
                                                <p className="font-semibold text-sm">{xs.name}</p>
                                                <p className="text-xs text-slate-500">aSc Short: {xs.short || '—'}</p>
                                            </div>
                                            <select
                                                value={xmlSubjectMap[xs.id] || ''}
                                                onChange={e => setXmlSubjectMap(prev => ({ ...prev, [xs.id]: e.target.value }))}
                                                className="form-select text-sm"
                                            >
                                                <option value="">-- Skip / Not Linked --</option>
                                                {subjects.map(s => (
                                                    <option key={s.id} value={s.id}>{s.name} ({s.code})</option>
                                                ))}
                                            </select>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {xmlMapTab === 'classes' && (
                                <div className="space-y-4">
                                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-700/50 grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                                        <div>
                                            <p className="font-semibold text-sm">Default Room (for cards without a room)</p>
                                            <p className="text-xs text-slate-500">Used when classroomids is blank in XML.</p>
                                        </div>
                                        <select
                                            value={defaultXmlRoomId}
                                            onChange={e => setDefaultXmlRoomId(e.target.value)}
                                            className="form-select text-sm"
                                        >
                                            <option value="">-- Select Default Room --</option>
                                            {rooms.map(r => (
                                                <option key={r.id} value={r.id}>{r.name}</option>
                                            ))}
                                        </select>
                                    </div>

                                    <div className="border dark:border-slate-700 rounded-lg divide-y dark:divide-slate-700 max-h-64 overflow-y-auto">
                                        {ascXml.classes.map(xc => (
                                            <div key={xc.id} className="p-3 grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                                                <div>
                                                    <p className="font-semibold text-sm">{xc.name}</p>
                                                    <p className="text-xs text-slate-500">aSc Short: {xc.short || '—'}</p>
                                                </div>
                                                <select
                                                    value={xmlClassMap[xc.id] || ''}
                                                    onChange={e => setXmlClassMap(prev => ({ ...prev, [xc.id]: e.target.value }))}
                                                    className="form-select text-sm"
                                                >
                                                    <option value="">-- Auto-detect from Subject --</option>
                                                    {courseLevelOptions.map(opt => (
                                                        <option key={opt.key} value={opt.key}>{opt.label}</option>
                                                    ))}
                                                </select>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                    {step === 'mapping' && userMapping && (
                        <div>
                            <h4 className="font-semibold text-lg flex items-center gap-2"><SparklesIcon className="w-6 h-6 text-teal-500" /> AI Column Mapping</h4>
                            <p className="text-sm text-slate-500 mb-2">The AI has suggested the following column mappings. Please review and correct them if necessary.</p>
                            <p className="text-xs text-slate-500 mb-4"><span className="text-red-500 font-bold">*</span> Indicates a required field.</p>
                            <div className="space-y-4">
                                {ALL_MAPPING_FIELDS.map(field => {
                                    const isRequired = MANDATORY_FIELDS.includes(field);
                                    return (
                                        <div key={field} className="grid grid-cols-2 gap-4 items-center">
                                            <label className="font-medium text-sm text-right capitalize">
                                                {field.replace(/([A-Z])/g, ' $1')}
                                                {isRequired && <span className="text-red-500 font-bold">*</span>}
                                                {!isRequired && <span className="text-xs text-slate-500 ml-1">(Optional)</span>}
                                                :
                                            </label>
                                            <div>
                                                <select value={userMapping[field] || ''} onChange={e => handleMappingChange(field, e.target.value)} className="form-select w-full">
                                                    <option value="">-- Not in file --</option>
                                                    {fileHeaders.map(h => <option key={h} value={h}>{h}</option>)}
                                                </select>
                                                {field === 'day' && <p className="mt-1 text-xs text-slate-500">If not mapped, the lesson will be scheduled for every operating day.</p>}
                                                {field === 'endTime' && <p className="mt-1 text-xs text-slate-500">If not mapped, duration is calculated from subject settings.</p>}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}
                    {step === 'preview' && parsedData && (
                        <div className="space-y-6">
                            <h4 className="font-semibold text-lg">Import Preview</h4>
                            {parsedData.invalid.length > 0 && (
                                <div><h5 className="font-semibold text-red-600">Skipped Rows ({parsedData.invalid.length})</h5><div className="mt-2 bg-red-50 dark:bg-red-900/50 p-2 rounded-md max-h-40 overflow-y-auto"><ul className="list-disc list-inside text-sm text-red-700 dark:text-red-300">{parsedData.invalid.map((item, i) => <li key={i}>Row {item.row.rowIndex}: {item.error}</li>)}</ul></div></div>
                            )}
                            <div><h5 className="font-semibold">Valid Entries ({parsedData.valid.length})</h5>{parsedData.valid.length > 0 ? <div className="mt-2 border rounded-lg overflow-hidden max-h-60 overflow-y-auto"><table className="min-w-full divide-y text-sm"><thead className="bg-slate-50 dark:bg-slate-700 sticky top-0"><tr><th className="px-2 py-1 text-left">Day</th><th className="px-2 py-1 text-left">Time</th><th className="px-2 py-1 text-left">Subject</th></tr></thead><tbody className="divide-y">{parsedData.valid.slice(0, 10).map((entry, i) => <tr key={i}><td className="px-2 py-1">{entry.day}</td><td className="px-2 py-1">{entry.startTime}-{entry.endTime}</td><td className="px-2 py-1">{subjects.find(s => s.id === entry.subjectId)?.name}</td></tr>)}</tbody></table>{parsedData.valid.length > 10 && <p className="text-center text-xs p-1 bg-slate-100 dark:bg-slate-700">...and {parsedData.valid.length - 10} more rows.</p>}</div> : <p className="text-sm text-slate-500 mt-2">No valid timetable entries could be parsed.</p>}</div>
                        </div>
                    )}
                </div>

                <div className="bg-slate-50 dark:bg-slate-700/50 px-4 py-3 sm:px-6 flex flex-row-reverse gap-2">
                    {step === 'xml_mapping' && <button onClick={handleConfirmXmlMapping} className="btn-primary">Preview Linked Timetable</button>}
                    {step === 'mapping' && <button onClick={handleConfirmMapping} className="btn-primary">Confirm Mapping & Preview</button>}
                    {step === 'preview' && <button onClick={handleFinalImport} disabled={!parsedData || parsedData.valid.length === 0} className="btn-primary">Import {parsedData?.valid.length || 0} Entries</button>}
                    {step === 'preview' && ascXml && <button onClick={() => setStep('xml_mapping')} className="btn-secondary">Back to Linking</button>}
                </div>
                <style>{`
                    .btn-primary { padding: 0.5rem 1rem; background-color: var(--color-primary); color: white; border-radius: 0.375rem; font-weight: 500; border: none; cursor: pointer; }
                    .btn-primary:hover:not(:disabled) { filter: brightness(0.9); }
                    .btn-primary:disabled { opacity: 0.5; cursor: not-allowed; }
                    .btn-secondary { padding: 0.5rem 1rem; background-color: #e5e7eb; color: #1f2937; border-radius: 0.375rem; font-weight: 500; border: none; cursor: pointer; }
                    .dark .btn-secondary { background-color: #4b5563; color: #e5e7eb; }
                    .form-select { display: block; width: 100%; border-radius: 0.375rem; border: 1px solid #d1d5db; padding: 0.5rem 2.5rem 0.5rem 0.75rem; background-color: white; appearance: none; background-image: url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%236b7280' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='M6 8l4 4 4-4'/%3e%3c/svg%3e"); background-position: right 0.5rem center; background-repeat: no-repeat; background-size: 1.5em 1.5em; }
                    .dark .form-select { border-color: #4b5563; background-color: #374151; color: white; }
                    .file-input{display:block;width:100%;font-size:.875rem;line-height:1.25rem;color:#6b7280;file:mr-4;file:px-4;file:py-2;file:rounded-full;file:border-0;file:text-sm;file:font-semibold;file:bg-[var(--color-primary)]/10;file:text-[var(--color-primary)];hover:file:bg-[var(--color-primary)]/20}.dark .file-input{color:#9ca3af;file:bg-slate-700;file:text-slate-200;hover:file:bg-slate-600}
                `}</style>
            </div>
        </div>
    );
};

