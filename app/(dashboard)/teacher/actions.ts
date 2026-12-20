
"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath, unstable_noStore as noStore } from "next/cache";
import { redirect } from "next/navigation";
import { getIstDateTimeParts, getIstMonthUtcBounds } from "@/lib/utils";
import { fetchBatchOnlyStudentIds } from "@/lib/teacher-batch-filter";

export async function getTeacherCapsules() {
    noStore();
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) return [];

    const { data, error } = await supabase
        .from("capsules")
        .select("*, topics(title, courses(title))")
        .eq("author_id", user.id)
        .order("created_at", { ascending: false });

    if (error) {
        console.error("Error fetching capsules:", error);
        return [];
    }

    return data;
}

export async function createCapsule(formData: FormData) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) redirect("/login");

    const title = formData.get("title") as string;
    const description = formData.get("description") as string;
    const videoUrl = formData.get("videoUrl") as string;

    // Hardcoded for V1 MVP: MathHorizon -> Grade 1 -> Counting to 10
    // In real app, these would come from select dropdowns or context
    // We need to fetch the Topic ID based on our seed data
    const { data: topic } = await supabase
        .from("topics")
        .select("id")
        .eq("title", "Counting to 10")
        .single();

    if (!topic) {
        // Fallback if seed data missing
        return { error: "Topic not found. Please run seed." };
    }

    const payload = {
        title,
        topic_id: topic.id,
        type: "video",
        status: "draft",
        author_id: user.id,
        content: {
            videoUrl,
            description,
        },
    };

    const { error } = await supabase.from("capsules").insert(payload);

    if (error) {
        return { error: error.message };
    }

    revalidatePath("/teacher", "page");
    return { success: true };
}

export async function getTeacherStats() {
    noStore();
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { students: 0, capsules: 0, hours: 0, monthlyClassCount: 0 };

    // 1. Active 1:1 Students assigned to this teacher (excluding batch-only enrollments)
    const { data: assignedRows } = await supabase
        .from('student_details')
        .select('id')
        .or(`assigned_teacher_id.eq.${user.id},assigned_teacher_id_2.eq.${user.id},assigned_teacher_id_3.eq.${user.id},assigned_teacher_id_4.eq.${user.id},assigned_teacher_id_5.eq.${user.id}`)
        .neq('status', 'inactive');

    const assignedIds = (assignedRows || []).map((r: { id: string }) => r.id);
    const batchOnlyStudentIds = await fetchBatchOnlyStudentIds(supabase, user.id, assignedIds);
    const studentCount = assignedIds.filter((id: string) => !batchOnlyStudentIds.has(id)).length;

    // 2. Total Capsules created by this teacher
    const { count: capsuleCount } = await supabase
        .from('capsules')
        .select('*', { count: 'exact', head: true })
        .eq('author_id', user.id);

    const { year: istYear, month: istMonth } = getIstDateTimeParts();
    const { startUtcIso: startOfCurrentMonth, endUtcIso: startOfNextMonth } = getIstMonthUtcBounds(istYear, istMonth);

    // 3 & 4. Completed teaching hours and count in current IST month
    // (Include pending/verified/NULL verification_status; exclude rejected and Student No Show / absent)
    const { data: classData } = await supabase
        .from('live_classes')
        .select('id, duration_hours, status, verification_status, student_attendance(status)')
        .eq('teacher_id', user.id)
        .eq('status', 'completed')
        .gte('scheduled_at', startOfCurrentMonth)
        .lt('scheduled_at', startOfNextMonth);

    const validCompletedClasses = (classData || []).filter((c: any) => {
        if (c.status === 'rejected' || c.verification_status === 'rejected') return false;
        const att = Array.isArray(c.student_attendance) ? c.student_attendance[0] : c.student_attendance;
        // Exclude Student No Show (absent)
        return att?.status !== 'absent';
    });

    const totalHours = validCompletedClasses.reduce((acc, curr) => acc + Number(curr.duration_hours || 0), 0) || 0;
    const monthlyClassCount = validCompletedClasses.length;

    // 5. Late Joinings in current IST month
    const { count: monthlyLateJoiningCount } = await supabase
        .from('live_classes')
        .select('*', { count: 'exact', head: true })
        .eq('teacher_id', user.id)
        .eq('tutor_joined_late', true)
        .gte('scheduled_at', startOfCurrentMonth)
        .lt('scheduled_at', startOfNextMonth);

    return {
        students: studentCount || 0,
        capsules: capsuleCount || 0,
        hours: totalHours,
        monthlyClassCount: monthlyClassCount || 0,
        monthlyLateJoiningCount: monthlyLateJoiningCount || 0
    };
}
