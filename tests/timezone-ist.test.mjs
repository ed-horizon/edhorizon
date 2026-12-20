import test from 'node:test';
import assert from 'node:assert/strict';
import {
    IST_TIMEZONE,
    getIstDateTimeParts,
    getIstMonthUtcBounds,
    parseIstDateTimeToUtcIso,
    toIstDateTimeLocalInput,
    formatDateTimeInZone,
    getLocalDateKey,
    formatStudentDisplayDateTime
} from '../lib/utils.ts';

test('getIstMonthUtcBounds: December 2026 starts Nov 30 18:30Z and ends Dec 31 18:30Z', () => {
    const { startUtcIso, endUtcIso } = getIstMonthUtcBounds(2026, 12);
    assert.equal(startUtcIso, '2026-11-30T18:30:00.000Z');
    assert.equal(endUtcIso, '2026-12-31T18:30:00.000Z');

    const startMs = new Date(startUtcIso).getTime();
    const endMs = new Date(endUtcIso).getTime();

    // 5:00 AM IST on Dec 1 (2026-11-30T23:30:00Z) MUST be in December IST
    const dec1At5amIst = new Date(parseIstDateTimeToUtcIso('2026-12-01', '05:00')).getTime();
    assert.ok(dec1At5amIst >= startMs && dec1At5amIst < endMs, '5:00 AM IST Dec 1 must fall in December IST');

    // 6:00 AM IST on Dec 1 (2026-12-01T00:30:00Z) MUST be in December IST
    const dec1At6amIst = new Date(parseIstDateTimeToUtcIso('2026-12-01', '06:00')).getTime();
    assert.ok(dec1At6amIst >= startMs && dec1At6amIst < endMs, '6:00 AM IST Dec 1 must fall in December IST');

    // 11:59 PM IST on Nov 30 (2026-11-30T18:29:00Z) MUST NOT be in December IST
    const nov30LateIst = new Date(parseIstDateTimeToUtcIso('2026-11-30', '23:59')).getTime();
    assert.ok(nov30LateIst < startMs, '11:59 PM IST Nov 30 must remain in November IST');
});

test('getIstDateTimeParts & getLocalDateKey: buckets early morning 5 AM and 6 AM IST classes onto Dec 1 regardless of server TZ', () => {
    const prevTz = process.env.TZ;
    process.env.TZ = 'UTC';
    try {
        const fiveAmUtc = '2026-11-30T23:30:00.000Z';
        const sixAmUtc = '2026-12-01T00:30:00.000Z';

        const p5 = getIstDateTimeParts(fiveAmUtc);
        assert.equal(p5.year, 2026);
        assert.equal(p5.month, 12);
        assert.equal(p5.day, 1);
        assert.equal(p5.timeHHMM, '05:00');
        assert.equal(getLocalDateKey(fiveAmUtc), '2026-12-01');

        const p6 = getIstDateTimeParts(sixAmUtc);
        assert.equal(p6.year, 2026);
        assert.equal(p6.month, 12);
        assert.equal(p6.day, 1);
        assert.equal(p6.timeHHMM, '06:00');
        assert.equal(getLocalDateKey(sixAmUtc), '2026-12-01');
    } finally {
        process.env.TZ = prevTz;
    }
});

test('parseIstDateTimeToUtcIso & toIstDateTimeLocalInput: round-trips IST wall times accurately across timezones', () => {
    const prevTz = process.env.TZ;
    process.env.TZ = 'America/New_York';
    try {
        const utcIso = parseIstDateTimeToUtcIso('2026-12-01', '05:00');
        assert.equal(utcIso, '2026-11-30T23:30:00.000Z');
        assert.equal(toIstDateTimeLocalInput(utcIso), '2026-12-01T05:00');
        assert.equal(formatDateTimeInZone(utcIso, 'hh:mm a', IST_TIMEZONE), '05:00 AM');
    } finally {
        if (prevTz === undefined) delete process.env.TZ;
        else process.env.TZ = prevTz;
    }
});

test('formatStudentDisplayDateTime (Option 2): shows IST in India and local + IST reference outside India', () => {
    const fiveAmIstDec1 = '2026-11-30T23:30:00.000Z';

    // Inside India (showDualTimezone = false)
    assert.equal(formatStudentDisplayDateTime(fiveAmIstDec1, false, 'hh:mm a'), '05:00 AM');

    // Outside India in US Eastern (showDualTimezone = true)
    const usDisplay = formatStudentDisplayDateTime(fiveAmIstDec1, true, 'hh:mm a', 'America/New_York');
    assert.equal(usDisplay, '06:30 PM, Nov 30 (05:00 AM IST, Dec 01)');
});
