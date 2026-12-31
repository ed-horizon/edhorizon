export interface StudentAttendanceEntry {
    status?: string | null;
}

export interface StudentNoShowClassRecord {
    id?: string | null;
    teacher_id?: string | null;
    status?: string | null;
    verification_status?: string | null;
    student_attendance?: StudentAttendanceEntry | StudentAttendanceEntry[] | null;
}

function hasAbsentAttendance(
    attendance?: StudentAttendanceEntry | StudentAttendanceEntry[] | null
): boolean {
    if (!attendance) return false;
    if (Array.isArray(attendance)) {
        return attendance.some((entry) => entry?.status === "absent");
    }
    return attendance.status === "absent";
}

/**
 * Count unique HR-verified completed student no-show classes per teacher.
 * Strictly requires status === 'completed', verification_status === 'verified',
 * and at least one student_attendance row with status === 'absent'.
 */
export function countVerifiedStudentNoShowsByTeacher(
    classes: StudentNoShowClassRecord[] | null | undefined
): Record<string, number> {
    const counts: Record<string, number> = {};
    const seenClassIds = new Set<string>();

    for (const c of classes || []) {
        if (!c?.teacher_id) continue;
        if (c.status !== "completed") continue;
        if (c.verification_status !== "verified") continue;
        if (!hasAbsentAttendance(c.student_attendance)) continue;

        if (c.id) {
            if (seenClassIds.has(c.id)) continue;
            seenClassIds.add(c.id);
        }

        counts[c.teacher_id] = (counts[c.teacher_id] || 0) + 1;
    }

    return counts;
}
