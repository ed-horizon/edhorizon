import test from "node:test";
import assert from "node:assert/strict";
import {
    ATTENDANCE_LOCK_WINDOW_MS,
    ATTENDANCE_UNLOCK_DELAY_MS,
    formatRemainingAttendanceWindow,
    isInEscalatedMissedAttendanceWindow,
    isInTeacherMissedAttendanceWindow,
    isUnfinalizedLiveClassStatus,
} from "../lib/attendance-alerts.ts";

const NOW = Date.parse("2026-12-21T12:00:00Z");

test("recognizes scheduled and ongoing as unfinalized live class statuses", () => {
    assert.equal(isUnfinalizedLiveClassStatus("scheduled"), true);
    assert.equal(isUnfinalizedLiveClassStatus("ongoing"), true);
    assert.equal(isUnfinalizedLiveClassStatus("completed"), false);
    assert.equal(isUnfinalizedLiveClassStatus("cancelled"), false);
    assert.equal(isUnfinalizedLiveClassStatus("rejected"), false);
});

test("excludes sessions under 20 minutes from teacher missed attendance window", () => {
    const nineteenMinsAgo = new Date(NOW - (ATTENDANCE_UNLOCK_DELAY_MS - 60_000)).toISOString();
    assert.equal(isInTeacherMissedAttendanceWindow(nineteenMinsAgo, NOW), false);
    assert.equal(isInEscalatedMissedAttendanceWindow(nineteenMinsAgo, NOW), false);
});

test("includes unfinalized sessions from 20 mins up to 24h in teacher window, then escalates at 24h+", () => {
    const twentyMinsAgo = new Date(NOW - ATTENDANCE_UNLOCK_DELAY_MS).toISOString();
    const twentyThreeHoursAgo = new Date(NOW - 23 * 60 * 60 * 1000).toISOString();
    const twentyFourHoursAgo = new Date(NOW - ATTENDANCE_LOCK_WINDOW_MS).toISOString();

    assert.equal(isInTeacherMissedAttendanceWindow(twentyMinsAgo, NOW), true);
    assert.equal(isInTeacherMissedAttendanceWindow(twentyThreeHoursAgo, NOW), true);
    assert.equal(isInTeacherMissedAttendanceWindow(twentyFourHoursAgo, NOW), false);

    assert.equal(isInEscalatedMissedAttendanceWindow(twentyThreeHoursAgo, NOW), false);
    assert.equal(isInEscalatedMissedAttendanceWindow(twentyFourHoursAgo, NOW), true);
});

test("formats remaining attendance window cleanly and stops once expired", () => {
    const twentyHoursAgo = new Date(NOW - (20 * 60 * 60 * 1000 + 15 * 60 * 1000)).toISOString();
    assert.equal(formatRemainingAttendanceWindow(twentyHoursAgo, NOW), "3h 45m left");

    const twentyFourHoursAgo = new Date(NOW - ATTENDANCE_LOCK_WINDOW_MS).toISOString();
    assert.equal(formatRemainingAttendanceWindow(twentyFourHoursAgo, NOW), null);
});
