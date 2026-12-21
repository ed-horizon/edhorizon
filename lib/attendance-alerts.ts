export const ATTENDANCE_UNLOCK_DELAY_MS = 20 * 60 * 1000;
export const ATTENDANCE_LOCK_WINDOW_MS = 24 * 60 * 60 * 1000;

export function isUnfinalizedLiveClassStatus(status?: string | null): boolean {
    return status === "scheduled" || status === "ongoing";
}

function getElapsedSinceScheduledMs(scheduledAt?: string | null, nowMs: number = Date.now()): number | null {
    if (!scheduledAt) return null;
    const scheduledMs = new Date(scheduledAt).getTime();
    if (!Number.isFinite(scheduledMs)) return null;
    return nowMs - scheduledMs;
}

/**
 * True when an unfinalized session has passed the 20-minute teaching lock
 * and is still inside the 24-hour teacher self-submission window.
 */
export function isInTeacherMissedAttendanceWindow(
    scheduledAt?: string | null,
    nowMs: number = Date.now()
): boolean {
    const elapsed = getElapsedSinceScheduledMs(scheduledAt, nowMs);
    if (elapsed === null) return false;
    return elapsed >= ATTENDANCE_UNLOCK_DELAY_MS && elapsed < ATTENDANCE_LOCK_WINDOW_MS;
}

/**
 * True when an unfinalized session has exceeded the 24-hour teacher cutoff
 * and must be escalated to HR, Operations, and Admin dashboards.
 */
export function isInEscalatedMissedAttendanceWindow(
    scheduledAt?: string | null,
    nowMs: number = Date.now()
): boolean {
    const elapsed = getElapsedSinceScheduledMs(scheduledAt, nowMs);
    if (elapsed === null) return false;
    return elapsed >= ATTENDANCE_LOCK_WINDOW_MS;
}

/**
 * Format human-readable remaining time before the 24-hour teacher lock expires.
 */
export function formatRemainingAttendanceWindow(
    scheduledAt?: string | null,
    nowMs: number = Date.now()
): string | null {
    const elapsed = getElapsedSinceScheduledMs(scheduledAt, nowMs);
    if (elapsed === null) return null;
    const remainingMs = ATTENDANCE_LOCK_WINDOW_MS - elapsed;
    if (remainingMs <= 0) return null;

    const totalMinutes = Math.max(1, Math.floor(remainingMs / (60 * 1000)));
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;

    if (hours > 0 && minutes > 0) {
        return `${hours}h ${minutes}m left`;
    }
    if (hours > 0) {
        return `${hours}h left`;
    }
    return `${minutes}m left`;
}
