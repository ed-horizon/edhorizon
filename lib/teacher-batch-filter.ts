import type { SupabaseClient } from "@supabase/supabase-js";
import { getBatchOnlyStudentIdsForTeacher } from "./batch-status";

/**
 * Fetch the subset of candidate student IDs who belong strictly to cohort batches
 * taught by `teacherId` and have no 1:1 schedule or 1:1 live class records with that teacher.
 */
export async function fetchBatchOnlyStudentIds(
    supabase: SupabaseClient,
    teacherId: string,
    candidateStudentIds: string[]
): Promise<Set<string>> {
    if (!teacherId || candidateStudentIds.length === 0) {
        return new Set();
    }

    const { data: teacherBatches, error: batchError } = await supabase
        .from("batches")
        .select("id")
        .eq("teacher_id", teacherId);

    if (batchError || !teacherBatches || teacherBatches.length === 0) {
        return new Set();
    }

    const batchIds = teacherBatches.map((b: { id: string }) => b.id);
    const { data: enrollments, error: enrollError } = await supabase
        .from("batch_enrollments")
        .select("student_id")
        .in("batch_id", batchIds)
        .in("student_id", candidateStudentIds)
        .neq("status", "dropped");

    if (enrollError || !enrollments || enrollments.length === 0) {
        return new Set();
    }

    const batchStudentIds = Array.from(
        new Set(enrollments.map((e: { student_id: string }) => e.student_id))
    );

    const [{ data: activeSchedules }, { data: liveClasses }] = await Promise.all([
        supabase
            .from("class_schedules")
            .select("student_id")
            .eq("teacher_id", teacherId)
            .eq("status", "active")
            .in("student_id", batchStudentIds),
        supabase
            .from("live_classes")
            .select("student_id")
            .eq("teacher_id", teacherId)
            .in("student_id", batchStudentIds),
    ]);

    return getBatchOnlyStudentIdsForTeacher({
        assignedStudentIds: candidateStudentIds,
        batchEnrolledStudentIdsForTeacher: batchStudentIds,
        activeScheduleStudentIdsForTeacher: (activeSchedules || []).map(
            (s: { student_id: string }) => s.student_id
        ),
        liveClassStudentIdsForTeacher: (liveClasses || []).map(
            (c: { student_id: string }) => c.student_id
        ),
    });
}
