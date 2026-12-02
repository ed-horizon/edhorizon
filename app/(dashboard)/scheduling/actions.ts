'use server'

import { createClient } from "@/lib/supabase/server"
import { revalidatePath, unstable_noStore as noStore } from "next/cache"
import { addDays, format, isAfter, parseISO, startOfDay, endOfDay } from "date-fns"
import { createAdminClient } from "@/lib/supabase/admin"
import { canManageSchedule, SCHEDULE_MANAGER_ROLES } from "@/lib/schedule-authorization"
import { getIstDateTimeParts, getLocalDateKey, parseIstDateTimeToUtcIso } from "@/lib/utils"
import {
    isPrimaryAllocatedTeacher,
    isTeacherAllocatedToStudent,
} from "@/lib/tutor-allocation"

interface SchedulePayload {
    student_id: string;
    title: string;
    meeting_link: string;
    pattern_days: number[]; // 0=Sun, 1=Mon, ..., 6=Sat
    time_of_day: string; // "HH:mm"
    duration_hours: number;
    start_date: string; // "YYYY-MM-DD"
    end_date: string; // "YYYY-MM-DD"
    teacher_id?: string;
    parent_note?: string;
    clientOffsetMinutes?: number;
    day_timings?: Record<number, string>; // Maps day of week (0-6) to "HH:mm"
}

type SubjectDetails = {
    classes_per_month?: number | null;
    subject_name_1?: string | null;
    classes_per_month_2?: number | null;
    subject_name_2?: string | null;
    classes_per_month_3?: number | null;
    subject_name_3?: string | null;
    classes_per_month_4?: number | null;
    subject_name_4?: string | null;
    classes_per_month_5?: number | null;
    subject_name_5?: string | null;
};

type LiveClassInsert = {
    teacher_id: string;
    student_id: string;
    title: string;
    meeting_link: string;
    scheduled_at: string;
    duration_hours: number;
    schedule_id: string;
    status: 'scheduled';
    parent_note?: string;
};

function getErrorMessage(error: unknown) {
    return error instanceof Error ? error.message : "Unable to update the schedule.";
}

async function getScheduleActor(userId: string) {
    const adminClient = createAdminClient();
    const { data: profile, error } = await adminClient
        .from('profiles')
        .select('role')
        .eq('id', userId)
        .single();

    if (error || !profile?.role) return null;
    return {
        id: userId,
        role: String(profile.role),
        isManager: SCHEDULE_MANAGER_ROLES.has(String(profile.role))
    };
}

/**
 * Helper to compute specific dates between a start and end based on DOW patterns
 */
function computeDatesForPattern(
    startDate: Date, 
    endDate: Date, 
    patternDays: number[], 
    timeOfDay: string, 
    clientOffsetMinutes: number = 0,
    dayTimings?: Record<number, string>,
    holidayDateStrings?: Set<string>
) {
    const dates = []
    let current = startOfDay(startDate)
    const end = endOfDay(endDate)

    while (!isAfter(current, end)) {
        const dayOfWeek = current.getDay();
        const dateStr = format(current, 'yyyy-MM-dd')
        if (patternDays.includes(dayOfWeek) && !holidayDateStrings?.has(dateStr)) {
            let specificTime = (dayTimings && dayTimings[dayOfWeek]) ? dayTimings[dayOfWeek] : timeOfDay;
            if (!specificTime) {
                specificTime = "00:00:00";
            }
            const utcIso = parseIstDateTimeToUtcIso(dateStr, specificTime || "00:00:00");
            if (utcIso) {
                dates.push(utcIso);
            }
        }
        current = addDays(current, 1)
    }

    return dates
}

function limitDatesByMonthlyMax(dates: string[], maxPerMonth: number, _clientOffsetMinutes = 0) {
    if (maxPerMonth <= 0) return dates;
    const counts = new Map<string, number>();
    return dates.filter((date) => {
        // Bucket strictly by IST calendar month (YYYY-MM).
        const month = getLocalDateKey(date).slice(0, 7);
        const count = counts.get(month) || 0;
        if (count >= maxPerMonth) return false;
        counts.set(month, count + 1);
        return true;
    });
}

function resolveMaxClassesForSubject(title: string, details: SubjectDetails | null): number {
    if (!details) return 12;

    const titleLower = (title || "").toLowerCase();
    const sub1 = (details.subject_name_1 || "").toLowerCase();
    const sub2 = (details.subject_name_2 || "").toLowerCase();
    const sub3 = (details.subject_name_3 || "").toLowerCase();
    const sub4 = (details.subject_name_4 || "").toLowerCase();
    const sub5 = (details.subject_name_5 || "").toLowerCase();

    if (sub1 && titleLower.includes(sub1)) {
        return details.classes_per_month || 12;
    } else if (sub2 && titleLower.includes(sub2)) {
        return details.classes_per_month_2 || 12;
    } else if (sub3 && titleLower.includes(sub3)) {
        return details.classes_per_month_3 || 12;
    } else if (sub4 && titleLower.includes(sub4)) {
        return details.classes_per_month_4 || 12;
    } else if (sub5 && titleLower.includes(sub5)) {
        return details.classes_per_month_5 || 12;
    }

    return details.classes_per_month || 12;
}

export async function createClassSchedule(payload: SchedulePayload) {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) return { success: false, error: "Unauthorized" }

    // Server-side parameter validation to prevent anonymous/corrupt schedule configurations
    if (!payload.student_id) return { success: false, error: "Student selection is required." }
    if (!payload.title || !payload.title.trim()) return { success: false, error: "Subject title is required." }
    if (!payload.pattern_days || payload.pattern_days.length === 0) return { success: false, error: "At least one pattern day is required." }
    if (!payload.time_of_day) return { success: false, error: "Default time of day is required." }
    if (!payload.start_date || !payload.end_date) return { success: false, error: "Start and end dates are required." }

    try {
        const actor = await getScheduleActor(user.id);
        if (!actor || (!actor.isManager && actor.role !== 'teacher')) {
            return { success: false, error: "Unauthorized" };
        }

        const teacherId = (actor.isManager && payload.teacher_id) ? payload.teacher_id : user.id;

        if (!teacherId) {
            return { success: false, error: "Tutor assignment is required." }
        }

        const adminClient = createAdminClient();
        const { data: studentDetails } = await adminClient
            .from('student_details')
            .select(`
                classes_per_month,
                classes_per_month_2,
                classes_per_month_3,
                classes_per_month_4,
                classes_per_month_5,
                assigned_teacher_id,
                assigned_teacher_id_2,
                assigned_teacher_id_3,
                assigned_teacher_id_4,
                assigned_teacher_id_5,
                subject_name_1,
                subject_name_2,
                subject_name_3,
                subject_name_4,
                subject_name_5
            `)
            .eq('id', payload.student_id)
            .maybeSingle();

        if (!isTeacherAllocatedToStudent(studentDetails, teacherId)) {
            return {
                success: false,
                error: "This tutor is not allocated to the selected student. Please allocate the tutor to the student (or subject) in Student Directory first."
            };
        }

        // 1. Insert into class_schedules
        const { data: schedule, error: scheduleError } = await supabase
            .from('class_schedules')
            .insert({
                teacher_id: teacherId,
                student_id: payload.student_id,
                title: payload.title,
                meeting_link: payload.meeting_link,
                pattern_days: payload.pattern_days,
                time_of_day: payload.time_of_day,
                duration_hours: payload.duration_hours,
                start_date: payload.start_date,
                end_date: payload.end_date,
                status: 'active',
                day_timings: payload.day_timings || null
            })
            .select()
            .single()

        if (scheduleError) throw scheduleError

        // Archive any prior active schedules for the same student and subject to avoid overlapping schedule collisions
        const { data: existingActiveSchedules } = await supabase
            .from('class_schedules')
            .select('id')
            .eq('student_id', payload.student_id)
            .ilike('title', payload.title)
            .eq('status', 'active')
            .neq('id', schedule.id);

        if (existingActiveSchedules && existingActiveSchedules.length > 0) {
            const oldScheduleIds = existingActiveSchedules.map(s => s.id);

            // 1. Mark old schedules as cancelled
            await supabase
                .from('class_schedules')
                .update({ status: 'cancelled', updated_at: new Date().toISOString() })
                .in('id', oldScheduleIds);

            // 2. Remove uncompleted future classes from old schedules starting from payload.start_date
            await supabase
                .from('live_classes')
                .delete()
                .in('schedule_id', oldScheduleIds)
                .eq('status', 'scheduled')
                .gte('scheduled_at', payload.start_date);
        }

        // Sync meeting link & preferred time only for the student's primary allocated tutor
        if (isPrimaryAllocatedTeacher(studentDetails, teacherId)) {
            const timeHHMM = payload.time_of_day.substring(0, 5);
            const { error: studentUpdateError } = await supabase
                .from('student_details')
                .update({
                    preferred_meeting_link: payload.meeting_link,
                    preferred_time: timeHHMM
                })
                .eq('id', payload.student_id);

            if (studentUpdateError) {
                console.error("Error syncing student preferences in createClassSchedule:", studentUpdateError);
            }
        }

        const maxClasses = resolveMaxClassesForSubject(payload.title, studentDetails);

        // Fetch declared academy holidays to skip them automatically
        const { data: holidays } = await supabase
            .from('academy_holidays')
            .select('holiday_date');
        const holidayDateSet = new Set<string>((holidays || []).map((h: any) => String(h.holiday_date)));

        // 2. Compute individual class dates
        let computedDates = computeDatesForPattern(
            parseISO(payload.start_date),
            parseISO(payload.end_date),
            payload.pattern_days,
            payload.time_of_day,
            payload.clientOffsetMinutes || 0,
            payload.day_timings,
            holidayDateSet
        )

        // Limit occurrences by student's monthly limit
        computedDates = limitDatesByMonthlyMax(computedDates, maxClasses, payload.clientOffsetMinutes || 0);

        // Filter out dates that already have a non-cancelled class scheduled for this student at that exact time to prevent duplicates
        if (computedDates.length > 0) {
            const { data: existingClasses, error: fetchClassesError } = await supabase
                .from('live_classes')
                .select('scheduled_at')
                .eq('student_id', payload.student_id)
                .neq('status', 'cancelled')
                .in('scheduled_at', computedDates);

            if (fetchClassesError) throw fetchClassesError;

            const existingTimestamps = new Set(existingClasses?.map(c => new Date(c.scheduled_at).toISOString()) || []);
            computedDates = computedDates.filter(date => !existingTimestamps.has(new Date(date).toISOString()));
        }

        // 3. Bulk insert live_classes
        if (computedDates.length > 0) {
            const classPayloads = computedDates.map(date => {
                const item: LiveClassInsert = {
                    teacher_id: teacherId,
                    student_id: payload.student_id,
                    title: payload.title,
                    meeting_link: payload.meeting_link,
                    scheduled_at: date,
                    duration_hours: payload.duration_hours,
                    schedule_id: schedule.id,
                    status: 'scheduled'
                };
                if (payload.parent_note) {
                    item.parent_note = payload.parent_note;
                }
                return item;
            })

            const { error: classesError } = await supabase
                .from('live_classes')
                .insert(classPayloads)

            if (classesError) throw classesError
        }

        revalidatePath('/(dashboard)', 'layout')
        return { success: true }
    } catch (error: unknown) {
        console.error("createClassSchedule error:", error)
        return { success: false, error: getErrorMessage(error) }
    }
}

export async function updateClassSchedule(scheduleId: string, payload: Partial<SchedulePayload>) {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) return { success: false, error: "Unauthorized" }

    try {
        const actor = await getScheduleActor(user.id);
        const adminClient = createAdminClient();
        const { data: existing, error: fetchErr } = await adminClient
            .from('class_schedules')
            .select('id, teacher_id, student_id')
            .eq('id', scheduleId)
            .single()

        if (fetchErr || !existing) throw new Error("Schedule not found")
        if (!canManageSchedule(actor, existing.teacher_id)) {
            return { success: false, error: "Unauthorized" };
        }

        const { data: studentDetails } = await adminClient
            .from('student_details')
            .select(`
                classes_per_month,
                classes_per_month_2,
                classes_per_month_3,
                classes_per_month_4,
                classes_per_month_5,
                assigned_teacher_id,
                assigned_teacher_id_2,
                assigned_teacher_id_3,
                assigned_teacher_id_4,
                assigned_teacher_id_5,
                subject_name_1,
                subject_name_2,
                subject_name_3,
                subject_name_4,
                subject_name_5
            `)
            .eq('id', existing.student_id)
            .maybeSingle();

        if (!isTeacherAllocatedToStudent(studentDetails, existing.teacher_id)) {
            return {
                success: false,
                error: "This schedule's tutor is no longer allocated to the student. Cancel this schedule and assign the allocated tutor instead."
            };
        }

        // 1. Update schedule parent
        const { data: updatedSchedule, error: updateErr } = await supabase
            .from('class_schedules')
            .update({
                title: payload.title,
                meeting_link: payload.meeting_link,
                pattern_days: payload.pattern_days,
                time_of_day: payload.time_of_day,
                duration_hours: payload.duration_hours,
                end_date: payload.end_date, // Admin might extend it
                day_timings: payload.day_timings || null,
                updated_at: new Date().toISOString()
            })
            .eq('id', scheduleId)
            .select()
            .single()

        if (updateErr) throw updateErr

        // Sync meeting link & preferred time only for the student's primary allocated tutor
        if ((payload.meeting_link || payload.time_of_day) && isPrimaryAllocatedTeacher(studentDetails, existing.teacher_id)) {
            const updateFields: { preferred_meeting_link?: string; preferred_time?: string } = {};
            if (payload.meeting_link) updateFields.preferred_meeting_link = payload.meeting_link;
            if (payload.time_of_day) updateFields.preferred_time = payload.time_of_day.substring(0, 5);

            const { error: studentUpdateError } = await supabase
                .from('student_details')
                .update(updateFields)
                .eq('id', updatedSchedule.student_id);

            if (studentUpdateError) {
                console.error("Error syncing student preferences in updateClassSchedule:", studentUpdateError);
            }
        }

        // 2. Delete all FUTURE untouched live_classes associated with this schedule
        // Status must be exactly 'scheduled' (not completed/ongoing)
        const now = new Date().toISOString()
        const { error: deleteErr } = await supabase
            .from('live_classes')
            .delete()
            .eq('schedule_id', scheduleId)
            .eq('status', 'scheduled')
            .gt('scheduled_at', now)

        if (deleteErr) throw deleteErr

        const maxClasses = resolveMaxClassesForSubject(updatedSchedule.title, studentDetails);

        // Fetch declared academy holidays to skip them automatically
        const { data: updateHolidays } = await supabase
            .from('academy_holidays')
            .select('holiday_date');
        const updateHolidayDateSet = new Set<string>((updateHolidays || []).map((h: any) => String(h.holiday_date)));

        // 3. Regenerate future live_classes based on the new pattern
        // The effective start date for new calculations is Tomorrow (or Today if safe)
        const computedDates = computeDatesForPattern(
            parseISO(getIstDateTimeParts().dateKey), // Start from today's IST date
            parseISO(updatedSchedule.end_date),
            updatedSchedule.pattern_days,
            updatedSchedule.time_of_day,
            payload.clientOffsetMinutes || 0,
            payload.day_timings || updatedSchedule.day_timings,
            updateHolidayDateSet
        )

        // Filter out dates that are inherently in the past relative to right now 
        // computeDatesForPattern starts loop from 0:00 of today, so we filter.
        let futureDates = computedDates.filter(d => isAfter(parseISO(d), new Date()))

        // Limit occurrences by student's monthly limit
        futureDates = limitDatesByMonthlyMax(futureDates, maxClasses, payload.clientOffsetMinutes || 0);

        // Filter out dates that already have a non-cancelled class scheduled for this student at that exact time to prevent duplicates
        if (futureDates.length > 0) {
            const { data: existingClasses, error: fetchClassesError } = await supabase
                .from('live_classes')
                .select('scheduled_at')
                .eq('student_id', updatedSchedule.student_id)
                .neq('status', 'cancelled')
                .in('scheduled_at', futureDates);

            if (fetchClassesError) throw fetchClassesError;

            const existingTimestamps = new Set(existingClasses?.map(c => new Date(c.scheduled_at).toISOString()) || []);
            futureDates = futureDates.filter(date => !existingTimestamps.has(new Date(date).toISOString()));
        }

        if (futureDates.length > 0) {
            const classPayloads = futureDates.map(date => ({
                teacher_id: updatedSchedule.teacher_id,
                student_id: updatedSchedule.student_id,
                title: updatedSchedule.title,
                meeting_link: updatedSchedule.meeting_link,
                scheduled_at: date,
                duration_hours: updatedSchedule.duration_hours,
                schedule_id: scheduleId,
                status: 'scheduled'
            }))

            const { error: classesError } = await supabase
                .from('live_classes')
                .insert(classPayloads)

            if (classesError) throw classesError
        }

        revalidatePath('/(dashboard)', 'layout')
        return { success: true }
    } catch (error: unknown) {
        console.error("updateClassSchedule error:", error)
        return { success: false, error: getErrorMessage(error) }
    }
}

export async function cancelClassSchedule(scheduleId: string) {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) return { success: false, error: "Unauthorized" }

    try {
        const actor = await getScheduleActor(user.id);
        const adminClient = createAdminClient();
        const { data: existing, error: fetchErr } = await adminClient
            .from('class_schedules')
            .select('id, teacher_id')
            .eq('id', scheduleId)
            .single();

        if (fetchErr || !existing) throw new Error("Schedule not found");
        if (!canManageSchedule(actor, existing.teacher_id)) {
            return { success: false, error: "Unauthorized" };
        }

        const { error: cancelErr } = await supabase
            .from('class_schedules')
            .update({ status: 'cancelled' })
            .eq('id', scheduleId)

        if (cancelErr) throw cancelErr

        const now = new Date().toISOString()
        const { error: deleteErr } = await supabase
            .from('live_classes')
            .delete()
            .eq('schedule_id', scheduleId)
            .eq('status', 'scheduled')
            .gt('scheduled_at', now)

        if (deleteErr) throw deleteErr

        revalidatePath('/(dashboard)', 'layout')
        return { success: true }
    } catch (error: unknown) {
        console.error("cancelClassSchedule error:", error)
        return { success: false, error: getErrorMessage(error) }
    }
}

export async function getAllActiveSchedules() {
    noStore()
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error("Unauthorized")

    const actor = await getScheduleActor(user.id)
    if (!actor?.isManager) throw new Error("Unauthorized")
    
    // Admin query pulls all
    const { data, error } = await supabase
        .from('class_schedules')
        .select(`
            *,
            teacher:profiles!teacher_id(full_name, email),
            student:profiles!student_id(full_name)
        `)
        .eq('status', 'active')
        .order('created_at', { ascending: false })

    if (error) throw error
    return data || []
}

export async function getTeacherSchedules(teacherId?: string) {
    noStore()
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    
    if (!user) return []

    const actor = await getScheduleActor(user.id)
    if (!actor || (!actor.isManager && actor.role !== 'teacher')) return []

    const targetId = actor.isManager ? (teacherId || user.id) : user.id

    const { data, error } = await supabase
        .from('class_schedules')
        .select(`
            *,
            student:profiles!student_id(full_name)
        `)
        .eq('teacher_id', targetId)
        .eq('status', 'active')
        .order('created_at', { ascending: false })

    if (error) throw error
    return data || []
}
