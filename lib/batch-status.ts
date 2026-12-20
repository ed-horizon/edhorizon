export type BatchStatusValue = 'upcoming' | 'ongoing' | 'completed' | 'cancelled';
export type BatchSessionStatusValue = 'scheduled' | 'completed' | 'not_conducted' | 'rescheduled' | 'cancelled';

export interface BatchSessionLike {
    status?: string | null;
}

export interface BatchSessionProgress {
    totalSessions: number;
    completedSessions: number;
    cancelledSessions: number;
    notConductedSessions: number;
    pendingSessions: number;
    targetSessions: number;
}

/**
 * Compute batch session progress excluding cancelled sessions from the active denominator
 * so cancelled + compensation classes stay aligned with the planned course session count.
 */
export function computeBatchSessionProgress(
    sessions: BatchSessionLike[] = [],
    courseDurationDays?: number | null
): BatchSessionProgress {
    const activeSessions = sessions.filter((s) => s.status !== 'cancelled');
    const completedSessions = sessions.filter((s) => s.status === 'completed').length;
    const cancelledSessions = sessions.filter((s) => s.status === 'cancelled').length;
    const notConductedSessions = sessions.filter((s) => s.status === 'not_conducted').length;
    const pendingSessions = sessions.filter(
        (s) => s.status === 'scheduled' || s.status === 'rescheduled'
    ).length;

    const targetSessions =
        typeof courseDurationDays === 'number' && courseDurationDays > 0
            ? courseDurationDays
            : activeSessions.length;

    return {
        totalSessions: activeSessions.length,
        completedSessions,
        cancelledSessions,
        notConductedSessions,
        pendingSessions,
        targetSessions,
    };
}

/**
 * Derive the batch's lifecycle status from its sessions while preserving manual cancellation.
 */
export function deriveBatchStatus(params: {
    currentStatus?: string | null;
    sessions: BatchSessionLike[];
    courseDurationDays?: number | null;
}): BatchStatusValue {
    const { currentStatus, sessions, courseDurationDays } = params;

    if (currentStatus === 'cancelled') {
        return 'cancelled';
    }

    const progress = computeBatchSessionProgress(sessions, courseDurationDays);

    if (
        progress.totalSessions > 0 &&
        progress.pendingSessions === 0 &&
        progress.completedSessions > 0 &&
        progress.completedSessions === progress.totalSessions
    ) {
        return 'completed';
    }

    if (progress.completedSessions > 0 || currentStatus === 'ongoing') {
        return 'ongoing';
    }

    return 'upcoming';
}

/**
 * Format batch status enum values for consistent UI badges across admin, tutor, and student views.
 */
export function formatBatchStatusLabel(status?: string | null): string {
    switch (status) {
        case 'completed':
            return 'Course Completed';
        case 'ongoing':
            return 'Ongoing';
        case 'cancelled':
            return 'Cancelled';
        case 'upcoming':
        default:
            return 'Upcoming';
    }
}

/**
 * Identify students who belong strictly to a teacher's cohort batch(es) and have no 1:1
 * schedule or 1:1 class history with that teacher, so they do not appear in the 1:1 Assigned Students list.
 */
export function getBatchOnlyStudentIdsForTeacher(params: {
    assignedStudentIds: Iterable<string>;
    batchEnrolledStudentIdsForTeacher: Iterable<string>;
    activeScheduleStudentIdsForTeacher: Iterable<string>;
    liveClassStudentIdsForTeacher: Iterable<string>;
}): Set<string> {
    const batchSet = new Set(params.batchEnrolledStudentIdsForTeacher);
    const scheduleSet = new Set(params.activeScheduleStudentIdsForTeacher);
    const liveClassSet = new Set(params.liveClassStudentIdsForTeacher);
    const excluded = new Set<string>();

    for (const studentId of params.assignedStudentIds) {
        if (batchSet.has(studentId) && !scheduleSet.has(studentId) && !liveClassSet.has(studentId)) {
            excluded.add(studentId);
        }
    }

    return excluded;
}
