
import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import type { AcademicLevel, Book, User, LibraryTransaction } from '../types';
import { PlusIcon } from './icons/PlusIcon';
import { SearchIcon } from './icons/SearchIcon';
import { Edit2Icon } from './icons/Edit2Icon';
import { TrashIcon } from './icons/TrashIcon';
import { QrCodeIcon } from './icons/QrCodeIcon';
import { FilterIcon } from './icons/FilterIcon';
import { BookOpenIcon } from './icons/BookOpenIcon';
import { ArchiveBoxIcon } from './icons/ArchiveBoxIcon';
import { MapPinIcon } from './icons/MapPinIcon';
import { ListIcon } from './icons/ListIcon';
import { DownloadIcon } from './icons/DownloadIcon';
import { ArrowPathIcon } from './icons/ArrowPathIcon';
import { CheckCircleIcon } from './icons/CheckCircleIcon';
import { ExclamationTriangleIcon } from './icons/ExclamationTriangleIcon';
import { XIcon } from './icons/XIcon';
import { FileTextIcon } from './icons/FileTextIcon';
import { SparklesIcon } from './icons/SparklesIcon';
import { apiService } from '../services/apiService';
import { localDb } from '../services/localDb';
import { getNextAccessionNumber, isAccessionNumberUnique, getDuplicateAccessionGroups, normAcc } from '../utils/accessionUtils';

import { BookQrCodeModal } from './BookQrCodeModal';
import { SmartLibraryImporterModal } from './SmartLibraryImporterModal';
import { BookPdfPreviewModal } from './BookPdfPreviewModal';

interface BookInventoryManagerProps {
    institutionId: string;
    users: User[];
    onLogAction: (action: string) => Promise<void>;
    onDataChange: () => void;
}

const norm = (val?: string | null) => (val || '').toString().trim().toLowerCase();

export const BookInventoryManager: React.FC<BookInventoryManagerProps> = ({
    institutionId,
    users,
    onLogAction,
    onDataChange
}) => {
    const [books, setBooks] = useState<Book[]>([]);
    const [transactions, setTransactions] = useState<LibraryTransaction[]>([]);
    const [liveLevels, setLiveLevels] = useState<AcademicLevel[]>([]);
    const [liveCourses, setLiveCourses] = useState<any[]>([]);
    const [liveEnrollments, setLiveEnrollments] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [categoryFilter, setCategoryFilter] = useState('All');
    const [availabilityFilter, setAvailabilityFilter] = useState<'All' | 'Available' | 'Circulating' | 'Out'>('All');
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(25);
    const [isAddingBook, setIsAddingBook] = useState(false);
    const [editingBook, setEditingBook] = useState<Book | null>(null);
    const [qrBook, setQrBook] = useState<Book | null>(null);
    const [pdfPreviewBook, setPdfPreviewBook] = useState<Book | null>(null);
    const [isPreviewingCatalogPdf, setIsPreviewingCatalogPdf] = useState(false);
    const [isImportModalOpen, setIsImportModalOpen] = useState(false);
    const [isResolvingDuplicates, setIsResolvingDuplicates] = useState(false);

    // Reset pagination to page 1 whenever filters or search change
    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, categoryFilter, availabilityFilter]);

    const [newBook, setNewBook] = useState<Partial<Book>>({
        title: '',
        author: '',
        isbn: '',
        accessionNumber: '',
        quantity: 1,
        available: 1,
        category: '',
        location: '',
        grade: ''
    });

    const duplicateAccessions = useMemo(() => {
        return getDuplicateAccessionGroups(books);
    }, [books]);

    const totalDuplicateBooksCount = useMemo(() => {
        let count = 0;
        duplicateAccessions.forEach(list => {
            count += list.length;
        });
        return count;
    }, [duplicateAccessions]);

    const accessionConflictBook = useMemo(() => {
        const acc = normAcc(newBook.accessionNumber);
        if (!acc) return null;
        return books.find(b => b.id !== editingBook?.id && normAcc(b.accessionNumber) === acc) || null;
    }, [newBook.accessionNumber, editingBook, books]);

    useEffect(() => {
        loadBooks();
        loadLiveGrades();
    }, [institutionId]);

    const loadLiveGrades = async () => {
        const matchesInst = (rec: any) => {
            if (!rec || typeof rec !== 'object') return false;
            const inst = String(rec.institutionId || rec.institution_id || '').trim();
            return !inst || !institutionId || institutionId === 'ALL' || inst.toLowerCase() === institutionId.toLowerCase();
        };
        try {
            const [remLevels, remCourses, remEnrollments] = await Promise.all([
                apiService.fetchAcademicLevels(institutionId).catch(() => []),
                apiService.fetchCourses(institutionId).catch(() => []),
                apiService.fetchModuleRecords<any>('student_enrollments', institutionId, undefined, { limit: 10000 }).catch(() => []),
            ]);

            let levels: any[] = Array.isArray(remLevels) ? remLevels : [];
            if (levels.length === 0) {
                const localLevels = await localDb.getAll<any>('academic_levels').catch(() => []);
                if (Array.isArray(localLevels)) levels = localLevels.filter(matchesInst);
            }

            let courses: any[] = Array.isArray(remCourses) ? remCourses : [];
            if (courses.length === 0) {
                const localCourses = await localDb.getAll<any>('courses').catch(() => []);
                if (Array.isArray(localCourses)) courses = localCourses.filter(matchesInst);
            }

            let enrollments: any[] = Array.isArray(remEnrollments) ? remEnrollments : [];
            if (enrollments.length === 0) {
                const localEnr = await localDb.getAll<any>('student_enrollments').catch(() => []);
                if (Array.isArray(localEnr)) enrollments = localEnr.filter(matchesInst);
            }

            setLiveLevels(levels);
            setLiveCourses(courses);
            setLiveEnrollments(enrollments);
        } catch (_) {
            setLiveLevels([]);
            setLiveCourses([]);
            setLiveEnrollments([]);
        }
    };

    const liveGrades = useMemo(() => {
        const seen = new Set<string>();
        const out: string[] = [];
        const isSyntheticId = (val: string) => /^(lvl|crs|c|enr|usr|inst|cls)[_-]/i.test(val);
        const add = (val?: any) => {
            if (val === null || val === undefined) return;
            const clean = String(val).replace(/\s+/g, ' ').trim();
            if (!clean || isSyntheticId(clean)) return;
            const key = clean.toLowerCase();
            if (seen.has(key)) return;
            seen.add(key);
            out.push(clean);
        };

        // 1. Live institutional Academic Levels
        liveLevels.forEach((lvl: any) => {
            add(lvl?.name || lvl?.levelName || lvl?.grade);
        });

        // 2. Live Courses & nested Course Levels (primary source for many EduAI schools)
        liveCourses.forEach((c: any) => {
            const cName = String(c?.name || c?.title || '').trim();
            let levelsArr: any[] = [];
            if (Array.isArray(c?.levels)) {
                levelsArr = c.levels;
            } else if (typeof c?.levels === 'string') {
                try { levelsArr = JSON.parse(c.levels); } catch (_) { levelsArr = []; }
            }
            if (levelsArr.length > 0) {
                levelsArr.forEach((l: any) => {
                    add(l?.name || l?.levelName || l?.label || (typeof l === 'string' ? l : ''));
                });
            }
            if (cName && /^(pp|pre[\s-]*primary|playgroup|baby|nursery|grade|form|year|std|standard|class|jss|sss)\b/i.test(cName)) {
                add(cName);
            } else if (cName && levelsArr.length === 0) {
                add(cName);
            }
        });

        // 3. Live Student Enrollments (exact grades students are actively enrolled in)
        liveEnrollments.forEach((enr: any) => {
            if (!enr) return;
            let meta = enr.metadata;
            if (typeof meta === 'string') {
                try { meta = JSON.parse(meta); } catch (_) { meta = {}; }
            }
            if (typeof meta !== 'object' || meta === null) meta = {};
            const g =
                enr.gradeLevel || enr.grade_level ||
                enr.studentClass || enr.student_class ||
                enr.className || enr.class_name ||
                enr.grade || enr.class ||
                meta.gradeLevel || meta.grade_level ||
                meta.studentClass || meta.student_class ||
                meta.className || meta.class_name ||
                meta.grade || meta.class || meta.form;
            add(g);
        });

        // 4. Live student grade assignments from Users prop
        (users || []).forEach((u: any) => {
            if (!u) return;
            const uInst = String(u?.institutionId || u?.institution_id || '').trim();
            if (uInst && institutionId && institutionId !== 'ALL' && uInst.toLowerCase() !== institutionId.toLowerCase()) {
                return;
            }
            let meta = u.metadata;
            if (typeof meta === 'string') {
                try { meta = JSON.parse(meta); } catch (_) { meta = {}; }
            }
            if (typeof meta !== 'object' || meta === null) meta = {};
            const g =
                u.academicLevel || u.academic_level ||
                u.studentClass || u.student_class ||
                u.gradeLevel || u.grade_level ||
                u.classLevel || u.class_level ||
                u.className || u.class_name ||
                u.grade ||
                meta.academicLevel || meta.studentClass || meta.gradeLevel || meta.className || meta.grade;
            add(g);
        });

        // 5. Any grades already saved on existing books
        books.forEach(b => add(b.grade));

        const getRank = (str: string) => {
            const lower = str.toLowerCase();
            if (lower === 'all levels') return 0;
            if (lower.startsWith('playgroup') || lower.startsWith('baby')) return 1;
            if (lower.startsWith('pp1')) return 2;
            if (lower.startsWith('pp2')) return 3;
            const gMatch = lower.match(/grade\s*(\d+)/);
            if (gMatch) return 10 + parseInt(gMatch[1], 10);
            const fMatch = lower.match(/form\s*(\d+)/);
            if (fMatch) return 40 + parseInt(fMatch[1], 10);
            const yMatch = lower.match(/year\s*(\d+)/);
            if (yMatch) return 60 + parseInt(yMatch[1], 10);
            return 100;
        };

        return out.sort((a, b) => {
            const ra = getRank(a);
            const rb = getRank(b);
            if (ra !== rb) return ra - rb;
            return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
        });
    }, [liveLevels, liveCourses, liveEnrollments, users, books, institutionId]);

    const normalizeBook = (raw: any, transList: LibraryTransaction[] = []): Book => {
        const id = String(raw.id || `bk_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`);
        const accNo = String(
            raw.accessionNumber || 
            raw.accession_number || 
            raw.accession_no || 
            raw.accNo || 
            raw.book_code || 
            raw.code || 
            id
        ).trim().toUpperCase();

        const title = String(raw.title || raw.book_title || raw.name || raw.bookName || 'Untitled Resource').trim();
        const author = String(raw.author || raw.author_name || raw.writer || raw.publisher || 'General / Unknown').trim();
        const isbn = String(raw.isbn || raw.isbn_number || raw.barcode || raw.code || 'N/A').trim();
        const category = String(raw.category || raw.classification || raw.genre || raw.subject || 'General').trim();
        const location = String(raw.location || raw.shelf || raw.shelf_location || raw.rack || '').trim();
        let meta = raw.metadata;
        if (typeof meta === 'string') {
            try { meta = JSON.parse(meta); } catch (_) { meta = {}; }
        }
        if (typeof meta !== 'object' || meta === null) meta = {};
        const grade = String(
            raw.grade ||
            raw.target_grade ||
            raw.targetGrade ||
            raw.class_level ||
            raw.classLevel ||
            raw.academic_level ||
            raw.academicLevel ||
            meta.grade ||
            meta.targetGrade ||
            ''
        ).trim() || undefined;
        const pdfUrl = String(raw.pdfUrl || raw.pdf_url || meta.pdfUrl || meta.pdf_url || '').trim() || undefined;

        // Stable addedDate extraction
        let addedDate = String(raw.addedDate || raw.added_date || raw.created_at || raw.createdAt || '');
        if (!addedDate) {
            const match = id.match(/bk_(\d{10,13})/);
            if (match) {
                const ts = Number(match[1]);
                if (!isNaN(ts) && ts > 1000000000000) {
                    addedDate = new Date(ts).toISOString();
                } else if (!isNaN(ts) && ts > 1000000000) {
                    addedDate = new Date(ts * 1000).toISOString();
                }
            }
        }
        if (!addedDate) {
            addedDate = '2024-01-01T00:00:00.000Z';
        }

        const qty = Math.max(1, Number(raw.quantity ?? raw.total_copies ?? raw.copies ?? raw.qty ?? 1));

        // Calculate real-time active loans
        const activeLoans = transList.filter(t => 
            (t.bookId === id || norm(t.bookId) === norm(accNo)) && 
            (t.status === 'issued' || t.status === 'overdue')
        ).length;

        // True available copies
        const storedAvail = raw.available != null ? Number(raw.available) : (raw.available_copies != null ? Number(raw.available_copies) : null);
        const available = storedAvail !== null 
            ? Math.min(qty, Math.max(0, storedAvail))
            : Math.max(0, qty - activeLoans);

        return {
            id,
            title,
            author,
            isbn,
            accessionNumber: accNo,
            quantity: qty,
            available,
            category,
            location,
            grade,
            ...(pdfUrl ? { pdfUrl } : {}),
            addedDate,
            institutionId: String(raw.institutionId || raw.institution_id || institutionId)
        } as Book;
    };

    const loadBooks = async () => {
        setLoading(true);
        try {
            // 1. Fetch remote records & transactions with unlimited limit
            const [rawBooks, rawTrans, idbBooks] = await Promise.all([
                apiService.fetchModuleRecords<any>('books', institutionId, undefined, { limit: 100000 }).catch(() => []),
                apiService.fetchModuleRecords<LibraryTransaction>('library_transactions', institutionId, undefined, { limit: 100000 }).catch(() => []),
                localDb.getAll<any>('books').catch(() => [])
            ]);

            const transList = Array.isArray(rawTrans) ? rawTrans : [];
            setTransactions(transList);

            // 2. Read from localStorage caches
            const localCaches: any[] = [];
            const cacheKeys = [
                `eduai_books_${institutionId}`,
                'eduai_books',
                'books'
            ];
            for (const key of cacheKeys) {
                try {
                    const raw = localStorage.getItem(key);
                    if (raw) {
                        const parsed = JSON.parse(raw);
                        if (Array.isArray(parsed)) {
                            localCaches.push(...parsed);
                        }
                    }
                } catch (_) {}
            }

            // 3. Institution match filter helper
            const matchesInst = (r: any) => {
                if (!r || typeof r !== 'object') return false;
                const inst = String(r.institutionId || r.institution_id || '').trim();
                if (!inst || !institutionId || institutionId === 'ALL') return true;
                return inst.toLowerCase() === institutionId.toLowerCase();
            };

            // 4. Union & deduplicate: remote, IndexedDB, and localStorage
            const bookMap = new Map<string, any>();
            const accToIdMap = new Map<string, string>();

            const registerRecord = (rec: any) => {
                if (!matchesInst(rec)) return;
                const normRec = normalizeBook(rec, transList);
                const accKey = normAcc(normRec.accessionNumber);

                // Check if already in map by primary ID
                if (bookMap.has(normRec.id)) {
                    const existing = bookMap.get(normRec.id);
                    bookMap.set(normRec.id, {
                        ...existing,
                        ...normRec,
                        quantity: normRec.quantity || existing.quantity,
                        available: normRec.available ?? existing.available,
                        addedDate: existing.addedDate || normRec.addedDate
                    });
                    return;
                }

                // Check if already in map by normalized accession number
                if (accKey && accToIdMap.has(accKey)) {
                    const existingId = accToIdMap.get(accKey)!;
                    const existing = bookMap.get(existingId);
                    if (existing) {
                        bookMap.set(existingId, {
                            ...existing,
                            ...normRec,
                            id: existing.id // preserve canonical id
                        });
                        return;
                    }
                }

                // New unique entry
                bookMap.set(normRec.id, normRec);
                if (accKey) {
                    accToIdMap.set(accKey, normRec.id);
                }
            };

            // Register records in order of authority (remote -> idb -> local caches)
            if (Array.isArray(rawBooks)) {
                rawBooks.forEach(b => registerRecord(b));
            }
            if (Array.isArray(idbBooks)) {
                idbBooks.forEach(b => registerRecord(b));
            }
            localCaches.forEach(b => registerRecord(b));

            const finalBooks = Array.from(bookMap.values());

            // 5. Sort newest first (descending by addedDate)
            finalBooks.sort((a, b) => {
                const timeA = new Date(a.addedDate || 0).getTime() || 0;
                const timeB = new Date(b.addedDate || 0).getTime() || 0;
                return timeB - timeA;
            });

            setBooks(finalBooks);

            // 6. Update local cache with complete merged catalogue
            try {
                localStorage.setItem(`eduai_books_${institutionId}`, JSON.stringify(finalBooks));
            } catch (_) {}
        } catch (error) {
            console.error('Error loading books:', error);
        } finally {
            setLoading(false);
        }
    };

    const categories = useMemo(() => {
        const cats = new Set<string>();
        books.forEach(b => {
            if (b.category && b.category.trim()) cats.add(b.category.trim());
        });
        return ['All', ...Array.from(cats).sort()];
    }, [books]);

    // Summary Statistics
    const stats = useMemo(() => {
        const totalTitles = books.length;
        const totalCopies = books.reduce((acc, b) => acc + (b.quantity || 0), 0);
        const availableCopies = books.reduce((acc, b) => acc + (b.available || 0), 0);
        const inCirculation = Math.max(0, totalCopies - availableCopies);
        const categoryCount = categories.filter(c => c !== 'All').length;

        return {
            totalTitles,
            totalCopies,
            availableCopies,
            inCirculation,
            categoryCount
        };
    }, [books, categories]);

    const filteredBooks = useMemo(() => {
        const query = searchTerm.toLowerCase().trim();
        const tokens = query.split(/\s+/).filter(Boolean);

        return books.filter(b => {
            // Category filter
            if (categoryFilter !== 'All' && norm(b.category) !== norm(categoryFilter)) {
                return false;
            }

            // Availability filter
            if (availabilityFilter === 'Available' && b.available <= 0) return false;
            if (availabilityFilter === 'Circulating' && (b.available >= b.quantity || b.quantity <= 0)) return false;
            if (availabilityFilter === 'Out' && b.available > 0) return false;

            // Search query tokens
            if (tokens.length > 0) {
                const searchHaystack = `${b.title} ${b.author} ${b.isbn} ${b.accessionNumber} ${b.category} ${b.location} ${b.grade || ''}`.toLowerCase();
                const allMatch = tokens.every(tok => searchHaystack.includes(tok));
                if (!allMatch) return false;
            }

            return true;
        });
    }, [books, searchTerm, categoryFilter, availabilityFilter]);

    const totalPages = Math.max(1, Math.ceil(filteredBooks.length / pageSize));

    useEffect(() => {
        if (currentPage > totalPages) {
            setCurrentPage(totalPages);
        }
    }, [totalPages, currentPage]);

    const paginatedBooks = useMemo(() => {
        const start = (currentPage - 1) * pageSize;
        return filteredBooks.slice(start, start + pageSize);
    }, [filteredBooks, currentPage, pageSize]);

    const startItemIndex = filteredBooks.length === 0 ? 0 : (currentPage - 1) * pageSize + 1;
    const endItemIndex = Math.min(filteredBooks.length, currentPage * pageSize);

    const handleOpenAddModal = () => {
        setIsAddingBook(true);
        setEditingBook(null);
        const nextAcc = getNextAccessionNumber(books);
        setNewBook({
            title: '',
            author: '',
            isbn: '',
            accessionNumber: nextAcc,
            quantity: 1,
            available: 1,
            category: '',
            location: '',
            grade: ''
        });
    };

    const handleSuggestNextAcc = () => {
        const nextAcc = getNextAccessionNumber(books, newBook.accessionNumber);
        setNewBook(prev => ({ ...prev, accessionNumber: nextAcc }));
    };

    const handleAutoResolveDuplicates = async () => {
        if (duplicateAccessions.size === 0) return;
        if (!confirm(`Found ${totalDuplicateBooksCount} books sharing ${duplicateAccessions.size} duplicate accession numbers.\n\nWould you like to automatically reassign unique, sequential accession numbers to all duplicate copies?`)) return;

        setIsResolvingDuplicates(true);
        try {
            const updatedBooks: Book[] = [];
            const currentPool = [...books];

            for (const [acc, bookList] of duplicateAccessions.entries()) {
                // Keep the first book as is (index 0)
                for (let i = 1; i < bookList.length; i++) {
                    const bookToUpdate = bookList[i];
                    const nextAcc = getNextAccessionNumber(currentPool, acc);
                    const modifiedBook: Book = {
                        ...bookToUpdate,
                        accessionNumber: nextAcc
                    };
                    updatedBooks.push(modifiedBook);

                    const poolIdx = currentPool.findIndex(b => b.id === bookToUpdate.id);
                    if (poolIdx !== -1) {
                        currentPool[poolIdx] = modifiedBook;
                    } else {
                        currentPool.push(modifiedBook);
                    }
                }
            }

            for (const book of updatedBooks) {
                await apiService.saveModuleRecord('books', {
                    ...book,
                    accession_number: book.accessionNumber,
                    institution_id: book.institutionId || institutionId
                });
            }

            await onLogAction(`Automatically resolved duplicate accession numbers for ${updatedBooks.length} books`);
            await loadBooks();
            onDataChange();
            alert(`Successfully reassigned unique accession numbers to ${updatedBooks.length} books!`);
        } catch (error: any) {
            console.error('Error resolving duplicates:', error);
            alert(`Failed to resolve duplicates: ${error.message || 'Database error'}`);
        } finally {
            setIsResolvingDuplicates(false);
        }
    };

    const handleFixSingleDuplicate = async (book: Book) => {
        try {
            const nextAcc = getNextAccessionNumber(books, book.accessionNumber);
            const updated = {
                ...book,
                accessionNumber: nextAcc,
                accession_number: nextAcc,
                institution_id: book.institutionId || institutionId
            };
            await apiService.saveModuleRecord('books', updated);
            await onLogAction(`Reassigned unique accession number for "${book.title}": ${book.accessionNumber} -> ${nextAcc}`);
            await loadBooks();
            onDataChange();
        } catch (error: any) {
            console.error('Error fixing duplicate:', error);
            alert(`Failed to reassign accession number: ${error.message}`);
        }
    };

    const handleSaveBook = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            const accNo = (newBook.accessionNumber || '').trim().toUpperCase() || getNextAccessionNumber(books);
            
            // Check for duplicate accession number
            const conflict = books.find(b => b.id !== editingBook?.id && normAcc(b.accessionNumber) === normAcc(accNo));
            if (conflict) {
                alert(`Cannot save book: Accession Number "${accNo}" is already in use by "${conflict.title}". Library standards require every book to have a unique accession number. Please click "Suggest Next ID" or enter a distinct number.`);
                return;
            }

            const qty = Math.max(1, Number(newBook.quantity || 1));
            const avail = editingBook 
                ? (newBook.quantity !== editingBook.quantity 
                    ? Math.max(0, qty - (editingBook.quantity - editingBook.available))
                    : (newBook.available ?? editingBook.available))
                : (newBook.available ?? qty);

            const nowIso = new Date().toISOString();
            const bookData: any = editingBook
                ? {
                    ...editingBook,
                    ...newBook,
                    title: (newBook.title || editingBook.title || '').trim(),
                    author: (newBook.author || editingBook.author || '').trim(),
                    accessionNumber: accNo,
                    accession_number: accNo,
                    isbn: (newBook.isbn || '').trim(),
                    category: (newBook.category || 'General').trim(),
                    location: (newBook.location || '').trim(),
                    grade: (newBook.grade || '').trim() || null,
                    pdf_url: ((newBook as any).pdfUrl || (newBook as any).pdf_url || '').trim() || null,
                    quantity: qty,
                    available: Math.min(qty, Math.max(0, avail)),
                    institutionId,
                    institution_id: institutionId
                }
                : {
                    ...newBook,
                    id: `bk_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
                    title: (newBook.title || 'Untitled Resource').trim(),
                    author: (newBook.author || 'General / Unknown').trim(),
                    accessionNumber: accNo,
                    accession_number: accNo,
                    isbn: (newBook.isbn || 'N/A').trim(),
                    category: (newBook.category || 'General').trim(),
                    location: (newBook.location || '').trim(),
                    grade: (newBook.grade || '').trim() || null,
                    pdf_url: ((newBook as any).pdfUrl || (newBook as any).pdf_url || '').trim() || null,
                    quantity: qty,
                    available: qty,
                    institutionId,
                    institution_id: institutionId,
                    addedDate: nowIso,
                    added_date: nowIso
                };

            // 1. Optimistic state update so added book immediately appears at top of inventory
            const normalizedSaved = normalizeBook(bookData, transactions);
            setBooks(prev => {
                const existingIdx = prev.findIndex(b => b.id === normalizedSaved.id || normAcc(b.accessionNumber) === normAcc(normalizedSaved.accessionNumber));
                let nextList: Book[];
                if (existingIdx >= 0) {
                    nextList = [...prev];
                    nextList[existingIdx] = normalizedSaved;
                } else {
                    nextList = [normalizedSaved, ...prev];
                }
                nextList.sort((a, b) => (new Date(b.addedDate || 0).getTime() || 0) - (new Date(a.addedDate || 0).getTime() || 0));
                try {
                    localStorage.setItem(`eduai_books_${institutionId}`, JSON.stringify(nextList));
                } catch (_) {}
                return nextList;
            });

            // 2. Direct IndexedDB write
            try {
                await localDb.upsert('books', bookData);
            } catch (_) {}

            // 3. Persist to API / Database
            await apiService.saveModuleRecord('books', bookData);
            await onLogAction(`${editingBook ? 'Updated' : 'Catalogued'} book: ${bookData.title} (${accNo})`);

            setIsAddingBook(false);
            setEditingBook(null);
            setNewBook({ title: '', author: '', isbn: '', accessionNumber: '', quantity: 1, available: 1, category: '', location: '', grade: '' });
            setCurrentPage(1); // Jump to page 1 where newly added book is located

            // 4. Background refresh to reconcile with server state
            await loadBooks();
            onDataChange();
        } catch (error: any) {
            console.error('Book Save Error:', error);
            alert(`Failed to save book record: ${error.message || 'Unknown database error'}`);
        }
    };

    const handleImportBooks = async (
        items: any[],
        onProgress?: (progress: { done: number; total: number; batch: number; totalBatches: number }) => void
    ) => {
        try {
            const nowIso = new Date().toISOString();
            const baseTs = Date.now();
            const normalizedItems = items.map((item, idx) => ({
                ...item,
                id: item.id || `bk_${baseTs}_${idx}_${Math.random().toString(36).substr(2, 6)}`,
                accession_number: item.accessionNumber || item.accession_number,
                grade: (item.grade || '').trim() || undefined,
                institution_id: item.institutionId || item.institution_id || institutionId,
                quantity: item.quantity || 1,
                available: item.available ?? item.quantity ?? 1,
                addedDate: item.addedDate || item.added_date || nowIso,
                added_date: item.addedDate || item.added_date || nowIso
            }));

            // 1. Optimistic state update with imported books
            const importedNormBooks = normalizedItems.map(it => normalizeBook(it, transactions));
            setBooks(prev => {
                const map = new Map<string, Book>();
                prev.forEach(b => map.set(b.id, b));
                importedNormBooks.forEach(b => map.set(b.id, b));
                const merged = Array.from(map.values()).sort((a, b) => 
                    (new Date(b.addedDate || 0).getTime() || 0) - (new Date(a.addedDate || 0).getTime() || 0)
                );
                try {
                    localStorage.setItem(`eduai_books_${institutionId}`, JSON.stringify(merged));
                } catch (_) {}
                return merged;
            });

            // 2. Persist to IndexedDB in one bulk write (non-blocking if slow)
            const idbPromise = localDb.bulkPut('books', normalizedItems).catch(() => {});

            // 3. Bulk upsert to API in chunks of 200 (turns 1,000 sequential calls into 5 batch calls)
            const CHUNK_SIZE = 200;
            const total = normalizedItems.length;
            const totalBatches = Math.max(1, Math.ceil(total / CHUNK_SIZE));
            let done = 0;

            onProgress?.({ done: 0, total, batch: 1, totalBatches });

            for (let i = 0; i < total; i += CHUNK_SIZE) {
                const batchIndex = Math.floor(i / CHUNK_SIZE) + 1;
                const chunk = normalizedItems.slice(i, i + CHUNK_SIZE);
                try {
                    await apiService.saveModuleRecords('books', chunk);
                } catch (bulkErr) {
                    console.warn(`[BookImport] Bulk batch ${batchIndex}/${totalBatches} failed, retrying in parallel sub-batches:`, bulkErr);
                    // Fallback: small concurrent sub-batches of 10 so one bad row doesn't stall the whole import
                    const SUB_SIZE = 10;
                    for (let j = 0; j < chunk.length; j += SUB_SIZE) {
                        const sub = chunk.slice(j, j + SUB_SIZE);
                        await Promise.all(sub.map(item => apiService.saveModuleRecord('books', item)));
                    }
                }
                done += chunk.length;
                onProgress?.({ done, total, batch: batchIndex, totalBatches });
            }

            await idbPromise;
            void onLogAction(`Batch imported ${items.length} book titles into inventory`).catch(() => {});
            setCurrentPage(1);
            // Refresh in background so the UI completes immediately without waiting for a full 100k refetch
            void loadBooks();
            onDataChange();
            setIsImportModalOpen(false);
        } catch (error: any) {
            console.error('Import error:', error);
            throw new Error(`Failed to import books: ${error.message}`);
        }
    };

    const handleDeleteBook = async (id: string) => {
        if (!confirm('Are you sure you want to delete this resource record? All associated lending history will be affected.')) return;
        try {
            // Optimistic removal from state
            setBooks(prev => {
                const nextList = prev.filter(b => b.id !== id);
                try {
                    localStorage.setItem(`eduai_books_${institutionId}`, JSON.stringify(nextList));
                } catch (_) {}
                return nextList;
            });
            try {
                await localDb.delete('books', id);
            } catch (_) {}
            await apiService.deleteModuleRecord('books', id);
            await onLogAction('Deleted resource record from catalogue registry');
            await loadBooks();
            onDataChange();
        } catch (error: any) {
            console.error('Delete error:', error);
            alert(`Failed to delete book: ${error.message || 'Database connection error'}`);
        }
    };

    const handlePrintQr = (book: Book) => {
        setQrBook(book);
        onLogAction(`Opened QR label portal for ${book.title}`);
    };

    return (
        <div className="space-y-6 animate-fade-in">
            {/* Inventory Overview HUD Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-white dark:bg-slate-800 p-5 rounded-[2rem] border border-slate-100 dark:border-slate-700 shadow-sm">
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Total Titles</p>
                    <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">{stats.totalTitles}</p>
                    <p className="text-[9px] font-bold text-slate-400 mt-0.5">{stats.categoryCount} Categories</p>
                </div>
                <div className="bg-white dark:bg-slate-800 p-5 rounded-[2rem] border border-slate-100 dark:border-slate-700 shadow-sm">
                    <p className="text-[10px] font-black uppercase tracking-widest text-indigo-400">Physical Stock</p>
                    <p className="text-2xl font-black text-indigo-600 dark:text-indigo-400 mt-1">{stats.totalCopies} <span className="text-xs font-bold text-slate-400">Copies</span></p>
                    <p className="text-[9px] font-bold text-indigo-400 mt-0.5">Total Institutional Assets</p>
                </div>
                <div className="bg-white dark:bg-slate-800 p-5 rounded-[2rem] border border-slate-100 dark:border-slate-700 shadow-sm">
                    <p className="text-[10px] font-black uppercase tracking-widest text-emerald-400">Available on Shelves</p>
                    <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">{stats.availableCopies} <span className="text-xs font-bold text-slate-400">Units</span></p>
                    <p className="text-[9px] font-bold text-emerald-400 mt-0.5">Ready for Issue</p>
                </div>
                <div className="bg-white dark:bg-slate-800 p-5 rounded-[2rem] border border-slate-100 dark:border-slate-700 shadow-sm">
                    <p className="text-[10px] font-black uppercase tracking-widest text-amber-400">In Circulation</p>
                    <p className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1">{stats.inCirculation} <span className="text-xs font-bold text-slate-400">Borrowed</span></p>
                    <p className="text-[9px] font-bold text-amber-400 mt-0.5">Active Patron Loans</p>
                </div>
            </div>

            {/* Duplicate Accession Alert Banner */}
            {totalDuplicateBooksCount > 0 && (
                <div className="p-5 bg-gradient-to-r from-amber-500/10 via-rose-500/10 to-indigo-500/10 border-2 border-amber-400/40 dark:border-amber-500/30 rounded-[2rem] flex flex-col md:flex-row items-start md:items-center justify-between gap-4 animate-fade-in">
                    <div className="flex items-center gap-3">
                        <div className="p-3 bg-amber-500 text-white rounded-2xl shadow-md shadow-amber-500/20">
                            <ExclamationTriangleIcon className="w-6 h-6" />
                        </div>
                        <div>
                            <h4 className="text-sm font-black uppercase tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
                                Duplicate Accession Numbers Detected ({totalDuplicateBooksCount} Books)
                            </h4>
                            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                                {duplicateAccessions.size} accession numbers ({Array.from(duplicateAccessions.keys()).slice(0, 4).join(', ')}{duplicateAccessions.size > 4 ? '...' : ''}) are shared across multiple books. Every physical copy must have a unique accession number to guarantee loan and inventory integrity.
                            </p>
                        </div>
                    </div>
                    <button
                        onClick={handleAutoResolveDuplicates}
                        disabled={isResolvingDuplicates}
                        className="px-5 py-3 bg-gradient-to-r from-amber-500 to-rose-600 hover:from-amber-600 hover:to-rose-700 text-white rounded-2xl text-xs font-black uppercase tracking-wider shadow-lg shadow-amber-500/20 transition-all active:scale-95 flex items-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-50"
                    >
                        {isResolvingDuplicates ? <ArrowPathIcon className="w-4 h-4 animate-spin" /> : <SparklesIcon className="w-4 h-4" />}
                        Auto-Resolve All Duplicates
                    </button>
                </div>
            )}

            {/* Toolbar */}
            <div className="flex flex-col md:flex-row gap-4 justify-between bg-white dark:bg-slate-800 p-4 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm">
                <div className="flex flex-1 flex-wrap gap-3">
                    <div className="relative flex-1 min-w-[240px]">
                        <SearchIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                        <input
                            type="text"
                            placeholder="Search by Title, Author, ISBN, Accession No, or Shelf..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-900 border-none rounded-2xl text-xs font-bold focus:ring-2 focus:ring-indigo-500"
                        />
                    </div>
                    <select
                        value={categoryFilter}
                        onChange={(e) => setCategoryFilter(e.target.value)}
                        className="bg-slate-50 dark:bg-slate-900 border-none rounded-2xl text-[10px] font-black uppercase tracking-widest px-4 py-2.5 focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                    >
                        {categories.map(cat => <option key={cat} value={cat}>{cat === 'All' ? 'All Categories' : cat}</option>)}
                    </select>
                    <select
                        value={availabilityFilter}
                        onChange={(e) => setAvailabilityFilter(e.target.value as any)}
                        className="bg-slate-50 dark:bg-slate-900 border-none rounded-2xl text-[10px] font-black uppercase tracking-widest px-4 py-2.5 focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                    >
                        <option value="All">All Stock Status</option>
                        <option value="Available">Available Only</option>
                        <option value="Circulating">Partially Borrowed</option>
                        <option value="Out">All Issued / Out</option>
                    </select>
                    <button
                        onClick={loadBooks}
                        className="px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 text-slate-500 hover:text-indigo-600 rounded-2xl transition-all flex items-center gap-2 cursor-pointer border border-slate-100 dark:border-slate-800"
                        title="Reload Inventory across Cloud & Local Storage"
                    >
                        <ArrowPathIcon className={`w-4 h-4 ${loading ? 'animate-spin text-indigo-600' : ''}`} />
                        <span className="text-[10px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
                            {books.length} Loaded
                        </span>
                    </button>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                    <button
                        onClick={() => setIsPreviewingCatalogPdf(true)}
                        disabled={filteredBooks.length === 0}
                        className="px-4 py-2.5 bg-rose-50 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400 rounded-2xl border border-rose-100 dark:border-rose-800 hover:bg-rose-600 hover:text-white transition-all flex items-center gap-2 text-[10px] font-black uppercase tracking-widest cursor-pointer disabled:opacity-50"
                        title="Preview & Export Complete Library Catalog PDF"
                    >
                        <FileTextIcon className="w-4 h-4" />
                        <span className="hidden sm:inline">Catalog PDF</span>
                    </button>
                    <button
                        onClick={() => setIsImportModalOpen(true)}
                        className="px-4 py-2.5 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-2xl border border-indigo-100 dark:border-indigo-800 hover:bg-indigo-600 hover:text-white transition-all flex items-center gap-2 text-[10px] font-black uppercase tracking-widest cursor-pointer"
                        title="Import from Excel / CSV"
                    >
                        <DownloadIcon className="w-4 h-4 rotate-180" />
                        <span className="hidden sm:inline">Batch Import</span>
                    </button>
                    <button
                        onClick={handleOpenAddModal}
                        className="btn-primary px-6 py-2.5 rounded-2xl flex items-center justify-center gap-2 text-[10px] font-black uppercase tracking-widest cursor-pointer shadow-lg shadow-indigo-200 dark:shadow-none"
                    >
                        <PlusIcon className="w-4 h-4" />
                        New Entry
                    </button>
                </div>
            </div>

            {/* Inventory List */}
            <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] border border-slate-100 dark:border-slate-700 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead>
                            <tr className="bg-slate-50 dark:bg-slate-900 border-b border-slate-100 dark:border-slate-700">
                                <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">Book Details</th>
                                <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">Category</th>
                                <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">Inventory Status</th>
                                <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">Shelf / Lab</th>
                                <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50 dark:divide-slate-700">
                            {paginatedBooks.map(book => {
                                const isDuplicate = duplicateAccessions.has(normAcc(book.accessionNumber));
                                return (
                                <tr key={book.id} className={`hover:bg-slate-50/50 dark:hover:bg-slate-700/30 transition-colors group ${isDuplicate ? 'bg-amber-50/30 dark:bg-amber-950/20' : ''}`}>
                                    <td className="px-6 py-5">
                                        <div className="flex items-center gap-4">
                                            <div className={`w-10 h-14 rounded-lg flex items-center justify-center border shadow-sm transition-transform group-hover:scale-105 ${
                                                isDuplicate 
                                                    ? 'bg-amber-50 dark:bg-amber-900/40 border-amber-300 dark:border-amber-700 text-amber-600'
                                                    : 'bg-slate-100 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-400'
                                            }`}>
                                                <BookOpenIcon className="w-5 h-5" />
                                            </div>
                                            <div>
                                                <p className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-tight">{book.title}</p>
                                                <p className="text-xs font-bold text-slate-500">By {book.author}</p>
                                                <div className="flex items-center gap-2 mt-1 flex-wrap">
                                                    {isDuplicate ? (
                                                        <span className="text-[9px] font-black px-2 py-0.5 bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-300 rounded-md border border-rose-300 dark:border-rose-800 flex items-center gap-1 font-mono" title="Duplicate Accession Number! Click the sparkle button to auto-assign a unique ID.">
                                                            ⚠️ {book.accessionNumber} (Duplicate)
                                                        </span>
                                                    ) : (
                                                        <span className="text-[9px] font-black px-2 py-0.5 bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 rounded-md font-mono">
                                                            {book.accessionNumber}
                                                        </span>
                                                    )}
                                                    <span className="text-[9px] font-bold text-slate-400">ISBN: {book.isbn}</span>
                                                </div>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-6 py-5">
                                        <div className="flex flex-col items-start gap-1">
                                            <span className="px-3 py-1 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-full text-[10px] font-black uppercase tracking-widest border border-indigo-100 dark:border-indigo-800">
                                                {book.category}
                                            </span>
                                            {book.grade && (
                                                <span className="px-2 py-0.5 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 rounded-md text-[9px] font-black uppercase tracking-wider border border-emerald-100 dark:border-emerald-800">
                                                    {book.grade}
                                                </span>
                                            )}
                                        </div>
                                    </td>
                                    <td className="px-6 py-5">
                                        <div className="space-y-1.5 min-w-[140px]">
                                            <div className="flex justify-between items-center">
                                                <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-md ${
                                                    book.available === 0 
                                                        ? 'bg-rose-50 dark:bg-rose-900/40 text-rose-600' 
                                                        : book.available < book.quantity 
                                                            ? 'bg-amber-50 dark:bg-amber-900/40 text-amber-600' 
                                                            : 'bg-emerald-50 dark:bg-emerald-900/40 text-emerald-600'
                                                }`}>
                                                    {book.available === 0 ? 'All Issued' : book.available < book.quantity ? `${book.quantity - book.available} in use` : 'Available'}
                                                </span>
                                                <span className="text-[10px] font-black text-slate-700 dark:text-slate-200">
                                                    {book.available} / {book.quantity}
                                                </span>
                                            </div>
                                            <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-900 rounded-full overflow-hidden">
                                                <div
                                                    className={`h-full transition-all duration-300 ${
                                                        book.available === 0 
                                                            ? 'bg-rose-500' 
                                                            : book.available < book.quantity 
                                                                ? 'bg-amber-500' 
                                                                : 'bg-emerald-500'
                                                    }`}
                                                    style={{ width: `${Math.min(100, Math.max(0, (book.available / (book.quantity || 1)) * 100))}%` }}
                                                />
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-6 py-5">
                                        <div className="flex items-center gap-2 text-slate-500">
                                            <MapPinIcon className="w-3 h-3" />
                                            <span className="text-xs font-bold uppercase tracking-tight">{book.location || 'Not Set'}</span>
                                        </div>
                                    </td>
                                    <td className="px-6 py-5">
                                        <div className="flex items-center justify-end gap-2">
                                            {isDuplicate && (
                                                <button
                                                    onClick={() => handleFixSingleDuplicate(book)}
                                                    className="p-2 text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-900/40 rounded-xl transition-all cursor-pointer"
                                                    title="Auto-Assign Unique Accession Number"
                                                >
                                                    <SparklesIcon className="w-4 h-4" />
                                                </button>
                                            )}
                                            <button
                                                onClick={() => setPdfPreviewBook(book)}
                                                className="p-2 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/40 rounded-xl transition-all cursor-pointer"
                                                title="PDF Preview / Print Accession Slip"
                                            >
                                                <FileTextIcon className="w-4 h-4" />
                                            </button>
                                            <button
                                                onClick={() => handlePrintQr(book)}
                                                className="p-2 text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/40 rounded-xl transition-all cursor-pointer"
                                                title="Print Label"
                                            >
                                                <QrCodeIcon className="w-4 h-4" />
                                            </button>
                                            <button
                                                onClick={() => { setEditingBook(book); setNewBook(book); setIsAddingBook(true); }}
                                                className="p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl transition-all cursor-pointer"
                                                title="Edit"
                                            >
                                                <Edit2Icon className="w-4 h-4" />
                                            </button>
                                            <button
                                                onClick={() => handleDeleteBook(book.id)}
                                                className="p-2 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/40 rounded-xl transition-all cursor-pointer"
                                                title="Delete"
                                            >
                                                <TrashIcon className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                                );
                            })}
                            {filteredBooks.length === 0 && !loading && (
                                <tr>
                                    <td colSpan={5} className="px-6 py-20 text-center">
                                        <div className="flex flex-col items-center gap-3">
                                            <div className="p-4 bg-slate-50 dark:bg-slate-900 rounded-full">
                                                <BookOpenIcon className="w-10 h-10 text-slate-300" />
                                            </div>
                                            <p className="text-sm font-black uppercase tracking-widest text-slate-400">No books found matching your criteria</p>
                                            <button onClick={() => { setIsAddingBook(true); setEditingBook(null); }} className="text-indigo-600 text-xs font-bold hover:underline">Catalogue your first book entry</button>
                                        </div>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Pagination Controls Footer */}
                {filteredBooks.length > 0 && (
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-4 px-6 py-4 border-t border-slate-100 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40">
                        <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 font-bold flex-wrap">
                            <span>
                                Showing <strong className="text-slate-900 dark:text-white font-black">{startItemIndex}</strong> to <strong className="text-slate-900 dark:text-white font-black">{endItemIndex}</strong> of <strong className="text-slate-900 dark:text-white font-black">{filteredBooks.length}</strong> resources
                            </span>
                            <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">|</span>
                            <div className="flex items-center gap-2">
                                <span className="text-[10px] uppercase tracking-wider text-slate-400">Per page:</span>
                                <select
                                    value={pageSize}
                                    onChange={(e) => {
                                        setPageSize(Number(e.target.value));
                                        setCurrentPage(1);
                                    }}
                                    className="px-2.5 py-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-black text-slate-700 dark:text-slate-200 outline-none cursor-pointer hover:border-indigo-500 transition-colors"
                                >
                                    <option value={15}>15</option>
                                    <option value={25}>25</option>
                                    <option value={50}>50</option>
                                    <option value={100}>100</option>
                                    <option value={500}>500</option>
                                    <option value={5000}>All (up to 5,000)</option>
                                </select>
                            </div>
                        </div>

                        <div className="flex items-center gap-1.5 flex-wrap">
                            <button
                                onClick={() => setCurrentPage(1)}
                                disabled={currentPage === 1}
                                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-black text-xs hover:border-indigo-500 hover:text-indigo-600 disabled:opacity-40 disabled:pointer-events-none transition-all cursor-pointer"
                                title="First Page"
                            >
                                « First
                            </button>
                            <button
                                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                                disabled={currentPage === 1}
                                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-black text-xs hover:border-indigo-500 hover:text-indigo-600 disabled:opacity-40 disabled:pointer-events-none transition-all cursor-pointer"
                            >
                                ‹ Prev
                            </button>

                            {/* Page Numbers */}
                            {(() => {
                                const pages: (number | string)[] = [];
                                const maxButtons = 5;
                                if (totalPages <= maxButtons) {
                                    for (let i = 1; i <= totalPages; i++) pages.push(i);
                                } else {
                                    pages.push(1);
                                    let start = Math.max(2, currentPage - 1);
                                    let end = Math.min(totalPages - 1, currentPage + 1);

                                    if (currentPage <= 3) {
                                        start = 2;
                                        end = 4;
                                    } else if (currentPage >= totalPages - 2) {
                                        start = totalPages - 3;
                                        end = totalPages - 1;
                                    }

                                    if (start > 2) pages.push('...');
                                    for (let i = start; i <= end; i++) pages.push(i);
                                    if (end < totalPages - 1) pages.push('...');
                                    pages.push(totalPages);
                                }

                                return pages.map((page, idx) => {
                                    if (page === '...') {
                                        return <span key={`ellipsis-${idx}`} className="px-2 text-slate-400 font-bold text-xs">…</span>;
                                    }
                                    const isCurrent = page === currentPage;
                                    return (
                                        <button
                                            key={page}
                                            onClick={() => setCurrentPage(Number(page))}
                                            className={`min-w-[34px] h-[34px] rounded-xl font-black text-xs transition-all cursor-pointer ${
                                                isCurrent
                                                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/30'
                                                    : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-indigo-500 hover:text-indigo-600'
                                            }`}
                                        >
                                            {page}
                                        </button>
                                    );
                                });
                            })()}

                            <button
                                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                                disabled={currentPage === totalPages}
                                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-black text-xs hover:border-indigo-500 hover:text-indigo-600 disabled:opacity-40 disabled:pointer-events-none transition-all cursor-pointer"
                            >
                                Next ›
                            </button>
                            <button
                                onClick={() => setCurrentPage(totalPages)}
                                disabled={currentPage === totalPages}
                                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-black text-xs hover:border-indigo-500 hover:text-indigo-600 disabled:opacity-40 disabled:pointer-events-none transition-all cursor-pointer"
                                title="Last Page"
                            >
                                Last »
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* Add/Edit Modal */}
            {isAddingBook && createPortal(
                <div
                    className="fixed inset-0 z-[150] flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in"
                    onClick={() => setIsAddingBook(false)}
                >
                    <div
                        className="bg-white dark:bg-slate-800 rounded-2xl sm:rounded-3xl w-full max-w-xl max-h-[90vh] flex flex-col shadow-2xl border border-slate-100 dark:border-slate-700 overflow-hidden"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center shrink-0">
                            <div>
                                <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">
                                    {editingBook ? 'Edit Catalog Entry' : 'New Book Intake'}
                                </h3>
                                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-0.5">Register resource to central database</p>
                            </div>
                            <button type="button" onClick={() => setIsAddingBook(false)} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl transition-all cursor-pointer">
                                <XIcon className="w-5 h-5 text-slate-400" />
                            </button>
                        </div>
                        <form onSubmit={handleSaveBook} className="flex flex-col flex-1 min-h-0">
                            <div className="px-5 py-4 overflow-y-auto flex-1">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                    <div className="sm:col-span-2 space-y-1">
                                        <label className="text-[10px] font-black uppercase text-slate-400 ml-0.5">Book Title</label>
                                        <input
                                            type="text" required
                                            value={newBook.title}
                                            onChange={(e) => setNewBook({ ...newBook, title: e.target.value })}
                                            className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border-2 border-transparent focus:border-indigo-500 rounded-xl text-sm font-bold transition-all"
                                            placeholder="e.g. Advanced Calculus for Engineers"
                                        />
                                    </div>
                                    <div className="sm:col-span-2 space-y-1">
                                        <label className="text-[10px] font-black uppercase text-slate-400 ml-0.5">Author / Publisher</label>
                                        <input
                                            type="text" required
                                            value={newBook.author}
                                            onChange={(e) => setNewBook({ ...newBook, author: e.target.value })}
                                            className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border-2 border-transparent focus:border-indigo-500 rounded-xl text-sm font-bold transition-all"
                                            placeholder="e.g. John Doe"
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <div className="flex items-center justify-between gap-2">
                                            <label className="text-[10px] font-black uppercase text-slate-400 ml-0.5 truncate">Accession No. (Unique)</label>
                                            <button
                                                type="button"
                                                onClick={handleSuggestNextAcc}
                                                className="text-[10px] font-black uppercase text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 flex items-center gap-0.5 hover:underline cursor-pointer whitespace-nowrap shrink-0"
                                                title="Generate next available sequential unique ID"
                                            >
                                                <SparklesIcon className="w-3 h-3" />
                                                Suggest Next
                                            </button>
                                        </div>
                                        <input
                                            type="text"
                                            required
                                            value={newBook.accessionNumber || ''}
                                            onChange={(e) => setNewBook({ ...newBook, accessionNumber: e.target.value.toUpperCase() })}
                                            className={`w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border-2 rounded-xl text-sm font-bold font-mono transition-all ${
                                                accessionConflictBook
                                                    ? 'border-rose-500 focus:border-rose-600 dark:border-rose-600'
                                                    : 'border-transparent focus:border-indigo-500'
                                            }`}
                                            placeholder="e.g. 04428 or LIB-001"
                                        />
                                        {accessionConflictBook && (
                                            <p className="text-[10px] font-bold text-rose-600 dark:text-rose-400 leading-tight">
                                                ⚠️ Already in use by &quot;{accessionConflictBook.title}&quot;.
                                            </p>
                                        )}
                                        {!accessionConflictBook && newBook.accessionNumber && (
                                            <p className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 leading-tight">
                                                ✓ Unique &amp; available
                                            </p>
                                        )}
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-[10px] font-black uppercase text-slate-400 ml-0.5">Standard Reference (ISBN)</label>
                                        <input
                                            type="text"
                                            value={newBook.isbn}
                                            onChange={(e) => setNewBook({ ...newBook, isbn: e.target.value })}
                                            className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border-2 border-transparent focus:border-indigo-500 rounded-xl text-sm font-bold transition-all"
                                            placeholder="ISBN-13 or ISSN"
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-[10px] font-black uppercase text-slate-400 ml-0.5">Quantity</label>
                                        <input
                                            type="number" required min="1"
                                            value={newBook.quantity}
                                            onChange={(e) => setNewBook({ ...newBook, quantity: parseInt(e.target.value) })}
                                            className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border-2 border-transparent focus:border-indigo-500 rounded-xl text-sm font-bold transition-all"
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-[10px] font-black uppercase text-slate-400 ml-0.5">Classification / Category</label>
                                        <input
                                            type="text" required list="category-list"
                                            value={newBook.category}
                                            onChange={(e) => setNewBook({ ...newBook, category: e.target.value })}
                                            className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border-2 border-transparent focus:border-indigo-500 rounded-xl text-sm font-bold transition-all"
                                            placeholder="e.g. Science, Literature, Tech"
                                        />
                                        <datalist id="category-list">
                                            {categories.filter(c => c !== 'All').map(c => <option key={c} value={c} />)}
                                        </datalist>
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-[10px] font-black uppercase text-slate-400 ml-0.5">Shelf Location / Unit</label>
                                        <input
                                            type="text"
                                            value={newBook.location}
                                            onChange={(e) => setNewBook({ ...newBook, location: e.target.value })}
                                            className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border-2 border-transparent focus:border-indigo-500 rounded-xl text-sm font-bold transition-all"
                                            placeholder="e.g. A2-S4 (Aisle 2, Shelf 4)"
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-[10px] font-black uppercase text-slate-400 ml-0.5">
                                            Target Grade / Class <span className="normal-case font-semibold text-slate-400/80">(Opt.)</span>
                                        </label>
                                        <select
                                            value={newBook.grade || ''}
                                            onChange={(e) => setNewBook({ ...newBook, grade: e.target.value })}
                                            className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border-2 border-transparent focus:border-indigo-500 rounded-xl text-sm font-bold transition-all cursor-pointer"
                                        >
                                            <option value="">-- Select Grade (Optional) --</option>
                                            <option value="All Levels">All Levels</option>
                                            {liveGrades
                                                .filter(g => g.toLowerCase() !== 'all levels')
                                                .map(g => (
                                                    <option key={g} value={g}>{g}</option>
                                                ))}
                                            {newBook.grade &&
                                                newBook.grade.toLowerCase() !== 'all levels' &&
                                                !liveGrades.some(g => g.toLowerCase() === newBook.grade!.toLowerCase()) && (
                                                    <option value={newBook.grade}>{newBook.grade}</option>
                                                )}
                                        </select>
                                        {liveGrades.length === 0 && (
                                            <p className="text-[10px] font-semibold text-amber-600 dark:text-amber-400 leading-tight">
                                                No live grades configured yet — add Academic Levels in Academics settings.
                                            </p>
                                        )}
                                    </div>
                                    <div className="sm:col-span-2 space-y-1">
                                        <label className="text-[10px] font-black uppercase text-slate-400 ml-0.5">Digital PDF / E-Book URL (Optional)</label>
                                        <input
                                            type="url"
                                            value={(newBook as any).pdfUrl || ''}
                                            onChange={(e) => setNewBook({ ...newBook, pdfUrl: e.target.value } as any)}
                                            className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border-2 border-transparent focus:border-indigo-500 rounded-xl text-sm font-bold transition-all"
                                            placeholder="https://example.com/books/sample-document.pdf"
                                        />
                                    </div>
                                </div>
                            </div>
                            <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 flex gap-2.5 shrink-0">
                                <button type="button" onClick={() => setIsAddingBook(false)} className="flex-1 py-2.5 bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl font-black uppercase tracking-wider text-xs transition-all cursor-pointer">Discard</button>
                                <button 
                                    type="submit" 
                                    disabled={Boolean(accessionConflictBook)}
                                    className="flex-[2] py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl font-black uppercase tracking-wider text-xs transition-all shadow-md shadow-indigo-500/20 cursor-pointer"
                                >
                                    {editingBook ? 'Update Registry' : 'Commit Entry'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>,
                document.body
            )}

            {qrBook && (
                <BookQrCodeModal
                    book={qrBook}
                    onClose={() => setQrBook(null)}
                />
            )}

            {pdfPreviewBook && (
                <BookPdfPreviewModal
                    book={pdfPreviewBook}
                    onClose={() => setPdfPreviewBook(null)}
                />
            )}

            {isPreviewingCatalogPdf && (
                <BookPdfPreviewModal
                    allBooks={filteredBooks}
                    onClose={() => setIsPreviewingCatalogPdf(false)}
                />
            )}

            {isImportModalOpen && (
                <SmartLibraryImporterModal
                    onClose={() => setIsImportModalOpen(false)}
                    onImport={handleImportBooks}
                    institutionId={institutionId}
                    existingBooks={books}
                    liveGrades={liveGrades}
                />
            )}
        </div>
    );
};

