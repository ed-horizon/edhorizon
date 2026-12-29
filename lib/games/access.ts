import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { getCachedProfile, getCachedUser } from "@/lib/auth-cache";
import { getUserFeatureAccess, listFeatureAccess } from "./store";
import type { AccessUserSummary, GameType } from "./types";

export const ADMIN_ROLES = ["super_admin", "admin"] as const;
export const TEACHER_ROLES = ["teacher"] as const;
export const STUDENT_ROLES = ["student", "parent"] as const;

export interface GamesViewer {
    id: string;
    email: string;
    role: string;
    fullName: string;
    isAdmin: boolean;
    isTeacher: boolean;
    isStudent: boolean;
    hasGamesAccess: boolean;
    /** null = all game types allowed; array = restricted to those specific game types */
    allowedGameTypes: GameType[] | null;
}

const ASSIGNED_TEACHER_COLUMNS = [
    "assigned_teacher_id",
    "assigned_teacher_id_2",
    "assigned_teacher_id_3",
    "assigned_teacher_id_4",
    "assigned_teacher_id_5",
] as const;

/**
 * Returns true if any teacher associated with this student (via student_details
 * subject slots or active recurring class_schedules) has Games enabled.
 */
async function studentHasEnabledTeacher(studentId: string): Promise<boolean> {
    const admin = createAdminClient();
    const [{ data: details }, { data: schedules }, accessRows] = await Promise.all([
        admin
            .from("student_details")
            .select(ASSIGNED_TEACHER_COLUMNS.join(","))
            .eq("id", studentId)
            .maybeSingle(),
        admin
            .from("class_schedules")
            .select("teacher_id")
            .eq("student_id", studentId)
            .neq("status", "cancelled"),
        listFeatureAccess(),
    ]);

    const enabledTeacherIds = new Set(
        accessRows
            .filter((row) => row.role_scope === "teacher" && row.enabled)
            .map((row) => row.user_id)
    );
    if (enabledTeacherIds.size === 0) return false;

    const teacherIds = new Set<string>();
    if (details) {
        const record = details as unknown as Record<string, string | null | undefined>;
        for (const col of ASSIGNED_TEACHER_COLUMNS) {
            const tid = record[col];
            if (tid) teacherIds.add(tid);
        }
    }
    for (const row of schedules ?? []) {
        if (row.teacher_id) teacherIds.add(row.teacher_id);
    }

    for (const tid of teacherIds) {
        if (enabledTeacherIds.has(tid)) return true;
    }
    return false;
}

export async function getGamesViewer(): Promise<GamesViewer | null> {
    const user = await getCachedUser();
    if (!user) return null;

    const profile = await getCachedProfile();
    const role = profile?.role || "student";
    const fullName = profile?.full_name || user.email?.split("@")[0] || "User";
    const isAdmin = (ADMIN_ROLES as readonly string[]).includes(role);
    const isTeacher = (TEACHER_ROLES as readonly string[]).includes(role);
    const isStudent = (STUDENT_ROLES as readonly string[]).includes(role);

    let hasGamesAccess = false;
    let allowedGameTypes: GameType[] | null = null;
    if (isAdmin) {
        hasGamesAccess = true;
        allowedGameTypes = null;
    } else if (isTeacher) {
        const accessRow = await getUserFeatureAccess(user.id);
        hasGamesAccess = Boolean(accessRow?.role_scope === "teacher" && accessRow.enabled);
        allowedGameTypes = Array.isArray(accessRow?.allowed_game_types)
            ? accessRow.allowed_game_types
            : null;
    } else if (isStudent) {
        // Students automatically inherit Games access when any of their teachers is enabled
        hasGamesAccess = await studentHasEnabledTeacher(user.id);
    }

    return {
        id: user.id,
        email: user.email || "",
        role,
        fullName,
        isAdmin,
        isTeacher,
        isStudent,
        hasGamesAccess,
        allowedGameTypes,
    };
}

export async function getVisibleStudentIdsForTeacher(viewer: GamesViewer): Promise<string[] | "all"> {
    if (viewer.isAdmin) return "all";
    if (!viewer.isTeacher) return [];

    const admin = createAdminClient();
    const filter = ASSIGNED_TEACHER_COLUMNS.map((col) => `${col}.eq.${viewer.id}`).join(",");
    const [{ data: assigned }, { data: schedules }] = await Promise.all([
        admin.from("student_details").select("id").or(filter),
        admin
            .from("class_schedules")
            .select("student_id")
            .eq("teacher_id", viewer.id)
            .neq("status", "cancelled"),
    ]);

    const ids = new Set<string>();
    for (const row of assigned ?? []) if (row.id) ids.add(row.id);
    for (const row of schedules ?? []) if (row.student_id) ids.add(row.student_id);
    return [...ids];
}

export async function getAccessDirectory(viewer: GamesViewer): Promise<{
    teachers: AccessUserSummary[];
    students: AccessUserSummary[];
}> {
    const admin = createAdminClient();
    const accessRows = await listFeatureAccess();
    const teacherAccessMap = new Map(
        accessRows
            .filter((row) => row.role_scope === "teacher")
            .map((row) => [
                row.user_id,
                {
                    enabled: row.enabled,
                    allowed_game_types: Array.isArray(row.allowed_game_types)
                        ? row.allowed_game_types
                        : null,
                },
            ])
    );

    let teachers: AccessUserSummary[] = [];
    if (viewer.isAdmin) {
        const { data: teacherProfiles } = await admin
            .from("profiles")
            .select("id, full_name, email, role")
            .eq("role", "teacher")
            .order("full_name", { ascending: true });

        teachers = (teacherProfiles ?? []).map((p) => {
            const access = teacherAccessMap.get(p.id);
            return {
                id: p.id,
                full_name: p.full_name || p.email?.split("@")[0] || "Teacher",
                email: p.email || "",
                role: p.role,
                enabled: access?.enabled ?? false,
                allowed_game_types: access?.allowed_game_types ?? null,
            };
        });
    }

    const visibleStudentIds = await getVisibleStudentIdsForTeacher(viewer);
    let studentProfiles: { id: string; full_name: string | null; email: string | null; role: string }[] = [];

    if (visibleStudentIds === "all") {
        const { data } = await admin
            .from("profiles")
            .select("id, full_name, email, role")
            .in("role", ["student", "parent"])
            .order("full_name", { ascending: true });
        studentProfiles = data ?? [];
    } else if (visibleStudentIds.length > 0) {
        const { data } = await admin
            .from("profiles")
            .select("id, full_name, email, role")
            .in("id", visibleStudentIds)
            .order("full_name", { ascending: true });
        studentProfiles = data ?? [];
    }

    const students: AccessUserSummary[] = studentProfiles.map((p) => ({
        id: p.id,
        full_name: p.full_name || p.email?.split("@")[0] || "Student",
        email: p.email || "",
        role: p.role,
        enabled: true, // Students of an enabled teacher automatically have access
    }));

    return { teachers, students };
}
