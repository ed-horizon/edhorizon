import "server-only";

import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export interface CachedProfile {
    id: string;
    email: string | null;
    role: string;
    full_name: string | null;
}

/**
 * Per-request memoized Supabase auth user lookup.
 * Eliminates duplicate `supabase.auth.getUser()` network round-trips across
 * layouts, pages, and server helpers within the same request.
 */
export const getCachedUser = cache(async () => {
    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();
    return user;
});

/**
 * Per-request memoized profile lookup for the authenticated user.
 */
export const getCachedProfile = cache(async (): Promise<CachedProfile | null> => {
    const user = await getCachedUser();
    if (!user) return null;

    const supabase = await createClient();
    const { data: profile } = await supabase
        .from("profiles")
        .select("id, email, role, full_name")
        .eq("id", user.id)
        .maybeSingle();

    if (!profile) {
        return {
            id: user.id,
            email: user.email ?? null,
            role: "student",
            full_name: user.email?.split("@")[0] ?? null,
        };
    }

    return {
        id: profile.id,
        email: profile.email ?? user.email ?? null,
        role: profile.role || "student",
        full_name: profile.full_name ?? null,
    };
});
