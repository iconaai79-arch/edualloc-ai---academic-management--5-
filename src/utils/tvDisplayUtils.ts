export type TvSlideId =
    | 'overview'
    | 'timetable'
    | 'attendance'
    | 'transport'
    | 'notices'
    | 'photos';

export type TvKeyAction =
    | 'left'
    | 'right'
    | 'up'
    | 'down'
    | 'ok'
    | 'back'
    | 'menu'
    | 'pause_toggle'
    | 'reload'
    | 'none';

export interface TvDeviceConfig {
    deviceId: string;
    institutionId: string;
    institutionName: string;
    logoUrl?: string | null;
    themeColor?: string | null;
    deviceName: string;
    playlist: TvSlideId[];
    dwellSeconds: number;
    tickerText?: string | null;
    pairedAt?: string;
}

export interface TvEmergencyAlert {
    id: string;
    title: string;
    message: string;
    severity: 'info' | 'warning' | 'critical';
    createdAt: string;
}

export interface TvTimetableSlot {
    id: string;
    className: string;
    subject: string;
    teacher?: string;
    room?: string;
    startTime: string; // HH:MM
    endTime: string;   // HH:MM
}

export interface TvAttendanceItem {
    id: string;
    personName: string;
    role: string;
    status: 'in' | 'out' | 'late';
    timeLabel: string;
}

export interface TvTransportRouteItem {
    id: string;
    routeName: string;
    vehicle?: string;
    departure?: string;
    status: 'on_time' | 'boarding' | 'delayed' | 'departed';
    note?: string;
}

export interface TvNoticeItem {
    id: string;
    title: string;
    body: string;
    category?: string;
    dateLabel?: string;
}

export interface TvPhotoItem {
    id: string;
    url: string;
    caption?: string;
    eventName?: string;
}

export interface TvFeedPayload {
    institutionName: string;
    logoUrl?: string | null;
    themeColor?: string | null;
    tickerText?: string | null;
    updatedAt: string;
    stats: {
        activeStudents: number;
        presentToday: number;
        staffCheckedIn: number;
        activeRoutes: number;
    };
    timetable: TvTimetableSlot[];
    attendance: TvAttendanceItem[];
    transport: TvTransportRouteItem[];
    notices: TvNoticeItem[];
    photos: TvPhotoItem[];
    galleryQrUrl?: string | null;
    alert?: TvEmergencyAlert | null;
}

export const DEFAULT_TV_PLAYLIST: TvSlideId[] = [
    'overview',
    'timetable',
    'attendance',
    'transport',
    'notices',
    'photos',
];

const PAIRING_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/**
 * Generates an easy-to-read 6-character pairing code (excludes confusing 0/O/1/I).
 */
export function generateTvPairingCode(length = 6): string {
    let out = '';
    for (let i = 0; i < length; i++) {
        const idx = Math.floor(Math.random() * PAIRING_ALPHABET.length);
        out += PAIRING_ALPHABET[idx];
    }
    return out;
}

/**
 * Maps browser keyboard events, Android TV D-pad events, and LG webOS Magic Remote
 * keyCodes (Back=461, Red=403, Green=404, Yellow=405, Blue=406) to TV actions.
 */
export function resolveTvKeyAction(e: { key?: string; keyCode?: number }): TvKeyAction {
    const code = e.keyCode ?? 0;
    const key = String(e.key || '').toLowerCase();

    // LG webOS Magic Remote hardware keys
    if (code === 461 || key === 'goback' || key === 'browserback') return 'back';
    if (code === 403) return 'reload';       // Red key
    if (code === 404) return 'pause_toggle'; // Green key
    if (code === 406) return 'menu';         // Blue key

    // Standard D-pad / keyboard
    if (key === 'arrowleft' || code === 37) return 'left';
    if (key === 'arrowright' || code === 39) return 'right';
    if (key === 'arrowup' || code === 38) return 'up';
    if (key === 'arrowdown' || code === 40) return 'down';
    if (key === 'enter' || key === 'select' || code === 13) return 'ok';
    if (key === 'escape' || key === 'backspace' || code === 27 || code === 8) return 'back';
    if (key === ' ' || key === 'p' || key === 'mediaplaypause') return 'pause_toggle';
    if (key === 'm' || key === 'contextmenu') return 'menu';
    if (key === 'r' || key === 'f5') return 'reload';

    return 'none';
}

export function getNextSlideIndex(currentIndex: number, length: number, step = 1): number {
    if (length <= 0) return 0;
    return ((currentIndex + step) % length + length) % length;
}

export function parseTimeToMinutes(hhmm: string): number | null {
    const m = String(hhmm || '').trim().match(/^(\d{1,2}):(\d{2})/);
    if (!m) return null;
    const h = parseInt(m[1], 10);
    const min = parseInt(m[2], 10);
    if (h < 0 || h > 23 || min < 0 || min > 59) return null;
    return h * 60 + min;
}

export function findCurrentAndNextSlots(
    slots: TvTimetableSlot[],
    nowMinutes: number
): { current: TvTimetableSlot[]; next: TvTimetableSlot[]; minutesUntilNext: number | null } {
    const current: TvTimetableSlot[] = [];
    const upcoming: Array<{ slot: TvTimetableSlot; startMin: number }> = [];

    for (const slot of slots || []) {
        const s = parseTimeToMinutes(slot.startTime);
        const e = parseTimeToMinutes(slot.endTime);
        if (s === null || e === null) continue;
        if (nowMinutes >= s && nowMinutes < e) {
            current.push(slot);
        } else if (s > nowMinutes) {
            upcoming.push({ slot, startMin: s });
        }
    }

    upcoming.sort((a, b) => a.startMin - b.startMin);
    const earliest = upcoming.length > 0 ? upcoming[0].startMin : null;
    const next = earliest !== null ? upcoming.filter(u => u.startMin === earliest).map(u => u.slot) : [];

    return {
        current,
        next,
        minutesUntilNext: earliest !== null ? earliest - nowMinutes : null,
    };
}

export function sanitizePlaylist(raw: unknown): TvSlideId[] {
    const allowed = new Set<TvSlideId>(DEFAULT_TV_PLAYLIST);
    if (!Array.isArray(raw)) return [...DEFAULT_TV_PLAYLIST];
    const clean = raw.filter((id): id is TvSlideId => allowed.has(id as TvSlideId));
    return clean.length > 0 ? Array.from(new Set(clean)) : [...DEFAULT_TV_PLAYLIST];
}

export function clampDwellSeconds(val: unknown): number {
    const n = Number(val);
    if (!Number.isFinite(n)) return 15;
    return Math.max(5, Math.min(120, Math.round(n)));
}

export function buildTvPairingUrl(origin: string, code: string): string {
    const clean = String(origin || '').replace(/\/+$/, '');
    return `${clean}/?view=tv_pair&code=${encodeURIComponent(code)}`;
}

export function buildDemoTvFeed(institutionName = 'EduAI Demo Campus'): TvFeedPayload {
    const now = new Date();
    const hh = now.getHours();
    const pad = (n: number) => String(n).padStart(2, '0');
    const curStart = `${pad(hh)}:00`;
    const curEnd = `${pad((hh + 1) % 24)}:00`;
    const nxtStart = `${pad((hh + 1) % 24)}:00`;
    const nxtEnd = `${pad((hh + 2) % 24)}:00`;

    return {
        institutionName,
        logoUrl: '/eduai_logo_3d.png',
        themeColor: '#4f46e5',
        tickerText: 'Welcome to EduAI Smart Campus TV • Reminder: Parent-Teacher briefing starts Friday at 2:00 PM • School buses depart promptly at 4:00 PM',
        updatedAt: now.toISOString(),
        stats: {
            activeStudents: 842,
            presentToday: 814,
            staffCheckedIn: 48,
            activeRoutes: 6,
        },
        timetable: [
            { id: 't1', className: 'Grade 7 East', subject: 'Mathematics', teacher: 'Mr. Kamau', room: 'Room 12', startTime: curStart, endTime: curEnd },
            { id: 't2', className: 'Grade 8 West', subject: 'Integrated Science', teacher: 'Ms. Wanjiku', room: 'Lab 2', startTime: curStart, endTime: curEnd },
            { id: 't3', className: 'Grade 9 North', subject: 'English Literature', teacher: 'Mr. Ochieng', room: 'Room 7', startTime: curStart, endTime: curEnd },
            { id: 't4', className: 'Form 2 A', subject: 'Computer Studies', teacher: 'Mrs. Muthoni', room: 'ICT Lab', startTime: nxtStart, endTime: nxtEnd },
            { id: 't5', className: 'Form 3 B', subject: 'Chemistry', teacher: 'Dr. Kipchoge', room: 'Lab 1', startTime: nxtStart, endTime: nxtEnd },
            { id: 't6', className: 'Form 4 East', subject: 'History & Gov.', teacher: 'Mr. Mutua', room: 'Hall B', startTime: nxtStart, endTime: nxtEnd },
        ],
        attendance: [
            { id: 'a1', personName: 'Grace Njeri', role: 'Grade 8 • Morning Gate', status: 'in', timeLabel: '06:54 AM' },
            { id: 'a2', personName: 'David Otieno', role: 'Mathematics Dept.', status: 'in', timeLabel: '07:02 AM' },
            { id: 'a3', personName: 'Amina Hassan', role: 'Grade 9 • Morning Gate', status: 'late', timeLabel: '07:41 AM' },
            { id: 'a4', personName: 'Peter Mwangi', role: 'Transport Driver', status: 'in', timeLabel: '06:30 AM' },
            { id: 'a5', personName: 'Faith Chebet', role: 'Librarian', status: 'in', timeLabel: '07:12 AM' },
        ],
        transport: [
            { id: 'r1', routeName: 'Westlands – Kilimani Express', vehicle: 'KDA 412B', departure: '16:00', status: 'on_time', note: 'Main Gate Bay 1' },
            { id: 'r2', routeName: 'Karen – Langata Line', vehicle: 'KCN 889T', departure: '16:05', status: 'boarding', note: 'Bay 2 • Boarding soon' },
            { id: 'r3', routeName: 'Thika Road Shuttle', vehicle: 'KDB 204M', departure: '16:15', status: 'delayed', note: '+10 min traffic advisory' },
            { id: 'r4', routeName: 'Rongai Morning/Evening', vehicle: 'KCR 551K', departure: '15:50', status: 'on_time', note: 'Bay 3' },
        ],
        notices: [
            { id: 'n1', title: 'Term 1 Mid-Term Assessment Schedule', body: 'Assessments begin next Monday at 8:00 AM. All learners must report with cleared stationery and ID cards.', category: 'Academics', dateLabel: 'This Week' },
            { id: 'n2', title: 'Annual Science & Innovation Fair', body: 'Project registration closes Wednesday at 4:00 PM at the ICT Center. Parents and alumni are welcome!', category: 'Events', dateLabel: 'Friday' },
            { id: 'n3', title: 'Library Extended Revision Hours', body: 'The main library will remain open until 6:30 PM on Tuesdays and Thursdays for candidate classes.', category: 'Library', dateLabel: 'Notice' },
        ],
        photos: [],
        galleryQrUrl: null,
        alert: null,
    };
}
