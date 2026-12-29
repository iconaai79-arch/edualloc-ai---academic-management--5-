import test from 'node:test';
import assert from 'node:assert/strict';
import {
    buildTvPairingUrl,
    clampDwellSeconds,
    findCurrentAndNextSlots,
    generateTvPairingCode,
    getNextSlideIndex,
    parseTimeToMinutes,
    resolveTvKeyAction,
    sanitizePlaylist,
} from './tvDisplayUtils.ts';

test('generateTvPairingCode returns unambiguous uppercase codes', () => {
    const code = generateTvPairingCode(6);
    assert.equal(code.length, 6);
    assert.match(code, /^[A-HJ-NP-Z2-9]{6}$/);
});

test('resolveTvKeyAction handles D-pad and LG webOS Magic Remote hardware keys', () => {
    assert.equal(resolveTvKeyAction({ keyCode: 461 }), 'back');
    assert.equal(resolveTvKeyAction({ keyCode: 403 }), 'reload');
    assert.equal(resolveTvKeyAction({ keyCode: 404 }), 'pause_toggle');
    assert.equal(resolveTvKeyAction({ keyCode: 406 }), 'menu');
    assert.equal(resolveTvKeyAction({ key: 'ArrowRight' }), 'right');
    assert.equal(resolveTvKeyAction({ key: 'Enter' }), 'ok');
    assert.equal(resolveTvKeyAction({ key: ' ' }), 'pause_toggle');
});

test('getNextSlideIndex wraps cleanly forward and backward', () => {
    assert.equal(getNextSlideIndex(5, 6, 1), 0);
    assert.equal(getNextSlideIndex(0, 6, -1), 5);
    assert.equal(getNextSlideIndex(2, 6, 1), 3);
});

test('findCurrentAndNextSlots identifies active period and upcoming countdown', () => {
    assert.equal(parseTimeToMinutes('08:30'), 510);
    const res = findCurrentAndNextSlots(
        [
            { id: '1', className: 'G7', subject: 'Math', startTime: '08:00', endTime: '08:40' },
            { id: '2', className: 'G7', subject: 'English', startTime: '08:40', endTime: '09:20' },
            { id: '3', className: 'G8', subject: 'Science', startTime: '08:40', endTime: '09:20' },
            { id: '4', className: 'G7', subject: 'History', startTime: '09:20', endTime: '10:00' },
        ],
        parseTimeToMinutes('08:25')!
    );
    assert.equal(res.current.length, 1);
    assert.equal(res.current[0].subject, 'Math');
    assert.equal(res.next.length, 2);
    assert.equal(res.minutesUntilNext, 15);
});

test('sanitizePlaylist, clampDwellSeconds, and buildTvPairingUrl validate inputs', () => {
    assert.deepEqual(sanitizePlaylist(['overview', 'invalid' as any, 'photos', 'overview']), ['overview', 'photos']);
    assert.equal(clampDwellSeconds(2), 5);
    assert.equal(clampDwellSeconds(300), 120);
    assert.equal(clampDwellSeconds('bad'), 15);
    assert.equal(
        buildTvPairingUrl('https://portal.eduai.co.ke/', 'AB23CD'),
        'https://portal.eduai.co.ke/?view=tv_pair&code=AB23CD'
    );
});
