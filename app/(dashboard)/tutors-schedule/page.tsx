import { createClient } from "@/lib/supabase/server";
import { getActiveTutorsForSchedule } from "@/app/(dashboard)/teacher/availability-actions";
import { buildTeacherSlotKey, type AvailabilityStatus } from "@/lib/tutor-availability";
import TutorsScheduleClient from "./TutorsScheduleClient";

export const dynamic = "force-dynamic";

export default async function TutorsSchedulePage() {
    const supabase = await createClient();

    const [fetchedTeachers, { data: fetchedSchedules }, { data: fetchedAvailability }] =
        await Promise.all([
            getActiveTutorsForSchedule(),
            supabase
                .from("class_schedules")
                .select(`
                    id,
                    teacher_id,
                    student_id,
                    title,
                    pattern_days,
                    time_of_day,
                    day_timings,
                    duration_hours,
                    status,
                    student:profiles!student_id(full_name)
                `)
                .eq("status", "active"),
            supabase
                .from("tutor_availability")
                .select("teacher_id, day_of_week, time_slot, status"),
        ]);

    const availabilityEntries: [string, AvailabilityStatus][] = (fetchedAvailability || []).map(
        (row: { teacher_id: string; day_of_week: number; time_slot: string; status: AvailabilityStatus }) => [
            buildTeacherSlotKey(row.teacher_id, row.day_of_week, row.time_slot),
            row.status,
        ]
    );

    return (
        <TutorsScheduleClient
            initialData={{
                teachers: fetchedTeachers || [],
                schedules: (fetchedSchedules || []) as never[],
                availabilityEntries,
            }}
        />
    );
}
