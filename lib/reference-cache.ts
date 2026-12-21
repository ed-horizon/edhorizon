import "server-only";

import { unstable_cache } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { filterActiveTutors } from "@/lib/tutor-availability";

export const CACHE_TAGS = {
    TEACHERS: "teachers-directory",
    HOLIDAYS: "academy-holidays",
    PIPELINE_STAGES: "pipeline-stages",
} as const;

/**
 * Cached active teachers directory (60s TTL, immediately invalidated via
 * `revalidateTag(CACHE_TAGS.TEACHERS, 'max')` on staff mutations).
 */
export const getCachedActiveTeachers = unstable_cache(
    async () => {
        const adminClient = createAdminClient();
        const { data, error } = await adminClient
            .from("profiles")
            .select(`
                id,
                full_name,
                email,
                staff_details (
                    status
                )
            `)
            .eq("role", "teacher")
            .order("full_name", { ascending: true });

        if (error) {
            console.error("getCachedActiveTeachers error:", error);
            return [];
        }

        return filterActiveTutors(data || []).map((t) => ({
            id: t.id,
            full_name: t.full_name,
            email: t.email,
        }));
    },
    ["active-teachers-directory"],
    { revalidate: 60, tags: [CACHE_TAGS.TEACHERS] }
);

/**
 * Cached academy holidays list (300s TTL, immediately invalidated via
 * `revalidateTag(CACHE_TAGS.HOLIDAYS, 'max')` on holiday mutations).
 */
export const getCachedAcademyHolidays = unstable_cache(
    async (year?: number, month?: number) => {
        const adminClient = createAdminClient();
        let query = adminClient
            .from("academy_holidays")
            .select("*")
            .order("holiday_date", { ascending: true });

        if (year && month) {
            const startMonth = `${year}-${String(month).padStart(2, "0")}-01`;
            const lastDay = new Date(year, month, 0).getDate();
            const endMonth = `${year}-${String(month).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
            query = query.gte("holiday_date", startMonth).lte("holiday_date", endMonth);
        }

        const { data, error } = await query;
        if (error) {
            console.error("getCachedAcademyHolidays error:", error.message);
            return [];
        }
        return data || [];
    },
    ["academy-holidays"],
    { revalidate: 300, tags: [CACHE_TAGS.HOLIDAYS] }
);

/**
 * Cached CRM pipeline stages (300s TTL, immediately invalidated via
 * `revalidateTag(CACHE_TAGS.PIPELINE_STAGES, 'max')` on stage mutations).
 */
export const getCachedPipelineStages = unstable_cache(
    async () => {
        const adminClient = createAdminClient();
        const { data, error } = await adminClient
            .from("pipeline_stages")
            .select("*")
            .order("order_index", { ascending: true });

        if (error) {
            console.error("getCachedPipelineStages error:", error);
            return [];
        }
        return data || [];
    },
    ["crm-pipeline-stages"],
    { revalidate: 300, tags: [CACHE_TAGS.PIPELINE_STAGES] }
);
