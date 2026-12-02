export interface StudentAllocationRecord {
    assigned_teacher_id?: string | null;
    assigned_teacher_id_2?: string | null;
    assigned_teacher_id_3?: string | null;
    assigned_teacher_id_4?: string | null;
    assigned_teacher_id_5?: string | null;
    subject_name_1?: string | null;
    subject_name_2?: string | null;
    subject_name_3?: string | null;
    subject_name_4?: string | null;
    subject_name_5?: string | null;
}

export const STUDENT_ALLOCATION_SELECT_COLUMNS =
    "assigned_teacher_id, assigned_teacher_id_2, assigned_teacher_id_3, assigned_teacher_id_4, assigned_teacher_id_5, subject_name_1, subject_name_2, subject_name_3, subject_name_4, subject_name_5" as const;

/**
 * Returns the deduplicated list of tutor IDs allocated across all subject slots
 * (`assigned_teacher_id` through `assigned_teacher_id_5`) for a student.
 */
export function getAllocatedTeacherIds(details: StudentAllocationRecord | null | undefined): string[] {
    if (!details) return [];
    const candidates = [
        details.assigned_teacher_id,
        details.assigned_teacher_id_2,
        details.assigned_teacher_id_3,
        details.assigned_teacher_id_4,
        details.assigned_teacher_id_5,
    ];
    const seen = new Set<string>();
    const result: string[] = [];
    for (const id of candidates) {
        if (typeof id === "string" && id.trim().length > 0 && !seen.has(id)) {
            seen.add(id);
            result.push(id);
        }
    }
    return result;
}

/**
 * Returns true strictly when `teacherId` is allocated to at least one subject slot
 * of `details`.
 */
export function isTeacherAllocatedToStudent(
    details: StudentAllocationRecord | null | undefined,
    teacherId: string | null | undefined
): boolean {
    if (!teacherId) return false;
    return getAllocatedTeacherIds(details).includes(teacherId);
}

/**
 * Returns true when `teacherId` is the student's primary (`assigned_teacher_id`) tutor.
 */
export function isPrimaryAllocatedTeacher(
    details: StudentAllocationRecord | null | undefined,
    teacherId: string | null | undefined
): boolean {
    return Boolean(teacherId && details?.assigned_teacher_id === teacherId);
}

/**
 * Returns the subject name(s) assigned to a specific allocated tutor on `details`.
 */
export function getSubjectsForAllocatedTeacher(
    details: StudentAllocationRecord | null | undefined,
    teacherId: string | null | undefined
): string[] {
    if (!details || !teacherId) return [];
    const pairs: Array<[string | null | undefined, string | null | undefined]> = [
        [details.assigned_teacher_id, details.subject_name_1],
        [details.assigned_teacher_id_2, details.subject_name_2],
        [details.assigned_teacher_id_3, details.subject_name_3],
        [details.assigned_teacher_id_4, details.subject_name_4],
        [details.assigned_teacher_id_5, details.subject_name_5],
    ];
    const subjects: string[] = [];
    const seen = new Set<string>();
    for (const [assignedId, subject] of pairs) {
        const cleanSubject = typeof subject === "string" ? subject.trim() : "";
        if (assignedId === teacherId && cleanSubject && !seen.has(cleanSubject.toLowerCase())) {
            seen.add(cleanSubject.toLowerCase());
            subjects.push(cleanSubject);
        }
    }
    return subjects;
}
