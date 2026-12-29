import "server-only";

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { DEMO_STARTER_GAMES } from "./presets";
import {
    isDefaultTemplateGame,
    isDefaultTemplateId,
    mergeWithDefaultTemplates,
} from "./templates";
import type {
    GameAssignment,
    GameConfig,
    GameFeatureAccessRow,
    GameSession,
    GameType,
    LearningGame,
} from "./types";

interface LocalDemoStore {
    games: LearningGame[];
    access: GameFeatureAccessRow[];
    assignments: GameAssignment[];
    sessions: GameSession[];
}

const STORE_DIR = path.join(process.cwd(), ".data");
const STORE_FILE = path.join(STORE_DIR, "games-demo-store.json");

let supabaseTablesAvailable: boolean | null = null;

async function hasSupabaseGameTables(): Promise<boolean> {
    if (supabaseTablesAvailable !== null) return supabaseTablesAvailable;
    try {
        const admin = createAdminClient();
        const { error } = await admin.from("learning_games").select("id").limit(1);
        supabaseTablesAvailable = !error;
    } catch {
        supabaseTablesAvailable = false;
    }
    return supabaseTablesAvailable;
}

function readLocalStore(): LocalDemoStore {
    try {
        if (fs.existsSync(STORE_FILE)) {
            const raw = fs.readFileSync(STORE_FILE, "utf8");
            const parsed = JSON.parse(raw) as Partial<LocalDemoStore>;
            return {
                games: mergeWithDefaultTemplates(
                    Array.isArray(parsed.games) ? parsed.games : [],
                    DEMO_STARTER_GAMES
                ),
                access: Array.isArray(parsed.access) ? parsed.access : [],
                assignments: Array.isArray(parsed.assignments) ? parsed.assignments : [],
                sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
            };
        }
    } catch {
        // Fall through to seed
    }
    const initial: LocalDemoStore = {
        games: [...DEMO_STARTER_GAMES],
        access: [],
        assignments: [],
        sessions: [],
    };
    writeLocalStore(initial);
    return initial;
}

function writeLocalStore(data: LocalDemoStore) {
    try {
        if (!fs.existsSync(STORE_DIR)) {
            fs.mkdirSync(STORE_DIR, { recursive: true });
        }
        fs.writeFileSync(STORE_FILE, JSON.stringify(data, null, 2), "utf8");
    } catch {
        // Ignore write errors on read-only filesystems
    }
}

export async function isUsingLocalDemoStore(): Promise<boolean> {
    return !(await hasSupabaseGameTables());
}

export async function listAllGames(): Promise<LearningGame[]> {
    if (await hasSupabaseGameTables()) {
        const admin = createAdminClient();
        const { data } = await admin
            .from("learning_games")
            .select("*")
            .order("updated_at", { ascending: false });
        const rows = (data ?? []) as LearningGame[];

        const creatorIds = Array.from(
            new Set(rows.map((r) => r.created_by).filter((id): id is string => Boolean(id)))
        );
        if (creatorIds.length > 0) {
            const { data: profiles } = await admin
                .from("profiles")
                .select("id, full_name, email")
                .in("id", creatorIds);
            const nameMap = new Map(
                (profiles ?? []).map((p) => [
                    p.id as string,
                    (p.full_name as string | null) ||
                        (p.email as string | null)?.split("@")[0] ||
                        "Teacher",
                ])
            );
            for (const row of rows) {
                if (row.created_by && !row.created_by_name) {
                    row.created_by_name = nameMap.get(row.created_by) ?? "Teacher";
                }
            }
        }

        return mergeWithDefaultTemplates(rows, DEMO_STARTER_GAMES);
    }
    const store = readLocalStore();
    return mergeWithDefaultTemplates(store.games, DEMO_STARTER_GAMES);
}

export async function getGameById(id: string): Promise<LearningGame | null> {
    if (isDefaultTemplateId(id)) {
        const template = DEMO_STARTER_GAMES.find((g) => g.id === id);
        return template ? { ...template } : null;
    }
    if (await hasSupabaseGameTables()) {
        const admin = createAdminClient();
        const { data } = await admin.from("learning_games").select("*").eq("id", id).maybeSingle();
        if (data) return data as LearningGame;
        return null;
    }
    const store = readLocalStore();
    return store.games.find((g) => g.id === id) ?? null;
}

export async function createOrUpdateGame(input: {
    id?: string;
    game_type: GameType;
    title: string;
    description: string;
    subject: string;
    grade_level: string;
    config: GameConfig;
    is_shared_template?: boolean;
    created_by: string;
    created_by_name?: string | null;
}): Promise<LearningGame> {
    const now = new Date().toISOString();

    const isUpdatingCustomGame = Boolean(input.id && !isDefaultTemplateId(input.id));

    if (await hasSupabaseGameTables()) {
        const admin = createAdminClient();
        if (isUpdatingCustomGame && input.id) {
            const { data, error } = await admin
                .from("learning_games")
                .update({
                    game_type: input.game_type,
                    title: input.title,
                    description: input.description,
                    subject: input.subject,
                    grade_level: input.grade_level,
                    config: input.config,
                    is_shared_template: input.is_shared_template ?? false,
                    updated_at: now,
                })
                .eq("id", input.id)
                .select("*")
                .single();
            if (error) throw new Error(error.message);
            return data as LearningGame;
        }
        const { data, error } = await admin
            .from("learning_games")
            .insert({
                game_type: input.game_type,
                title: input.title,
                description: input.description,
                subject: input.subject,
                grade_level: input.grade_level,
                config: input.config,
                is_shared_template: input.is_shared_template ?? false,
                created_by: input.created_by,
                created_at: now,
                updated_at: now,
            })
            .select("*")
            .single();
        if (error) throw new Error(error.message);
        return data as LearningGame;
    }

    const store = readLocalStore();
    const existingIdx = isUpdatingCustomGame && input.id
        ? store.games.findIndex((g) => g.id === input.id && !isDefaultTemplateGame(g))
        : -1;
    if (existingIdx >= 0) {
        const updated: LearningGame = {
            ...store.games[existingIdx],
            game_type: input.game_type,
            title: input.title,
            description: input.description,
            subject: input.subject,
            grade_level: input.grade_level,
            config: input.config,
            is_shared_template: input.is_shared_template ?? false,
            updated_at: now,
        };
        store.games[existingIdx] = updated;
        writeLocalStore(store);
        return updated;
    }

    const created: LearningGame = {
        id: `game-${crypto.randomUUID().slice(0, 8)}`,
        game_type: input.game_type,
        title: input.title,
        description: input.description,
        subject: input.subject,
        grade_level: input.grade_level,
        created_by: input.created_by,
        created_by_name: input.created_by_name ?? "Teacher",
        config: input.config,
        is_shared_template: input.is_shared_template ?? false,
        created_at: now,
        updated_at: now,
    };
    store.games.unshift(created);
    writeLocalStore(store);
    return created;
}

export async function deleteGameById(id: string): Promise<void> {
    if (isDefaultTemplateId(id)) {
        throw new Error("Default game templates cannot be deleted");
    }
    if (await hasSupabaseGameTables()) {
        const admin = createAdminClient();
        const { data: existing } = await admin
            .from("learning_games")
            .select("id, created_by, is_shared_template")
            .eq("id", id)
            .maybeSingle();
        if (existing && isDefaultTemplateGame(existing)) {
            throw new Error("Default game templates cannot be deleted");
        }
        await admin.from("learning_games").delete().eq("id", id);
        return;
    }
    const store = readLocalStore();
    store.games = store.games.filter((g) => g.id !== id || isDefaultTemplateGame(g));
    store.assignments = store.assignments.filter((a) => a.game_id !== id);
    writeLocalStore(store);
}

export async function listFeatureAccess(): Promise<GameFeatureAccessRow[]> {
    if (await hasSupabaseGameTables()) {
        const admin = createAdminClient();
        const { data } = await admin.from("game_feature_access").select("*");
        return (data ?? []) as GameFeatureAccessRow[];
    }
    return readLocalStore().access;
}

export async function getUserFeatureAccess(userId: string): Promise<GameFeatureAccessRow | null> {
    if (await hasSupabaseGameTables()) {
        const admin = createAdminClient();
        const { data } = await admin
            .from("game_feature_access")
            .select("*")
            .eq("user_id", userId)
            .maybeSingle();
        return (data as GameFeatureAccessRow | null) ?? null;
    }
    const store = readLocalStore();
    return store.access.find((a) => a.user_id === userId) ?? null;
}

export async function setUserFeatureAccess(input: {
    user_id: string;
    role_scope: "teacher" | "student";
    enabled: boolean;
    allowed_game_types?: GameType[] | null;
    granted_by: string;
}): Promise<GameFeatureAccessRow> {
    const now = new Date().toISOString();
    const hasExplicitAllowedTypes = input.allowed_game_types !== undefined;

    if (await hasSupabaseGameTables()) {
        const admin = createAdminClient();
        const payload: Record<string, unknown> = {
            user_id: input.user_id,
            role_scope: input.role_scope,
            enabled: input.enabled,
            granted_by: input.granted_by,
            updated_at: now,
        };
        if (hasExplicitAllowedTypes) {
            payload.allowed_game_types = input.allowed_game_types;
        }
        const { data, error } = await admin
            .from("game_feature_access")
            .upsert(payload, { onConflict: "user_id" })
            .select("*")
            .single();
        if (error) {
            if (
                hasExplicitAllowedTypes &&
                error.message.toLowerCase().includes("allowed_game_types")
            ) {
                throw new Error(
                    "Database migration required: run supabase/migrations/20261229120000_teacher_allowed_game_types.sql in Supabase SQL Editor."
                );
            }
            throw new Error(error.message);
        }
        return data as GameFeatureAccessRow;
    }

    const store = readLocalStore();
    const idx = store.access.findIndex((a) => a.user_id === input.user_id);
    const existingAllowed = idx >= 0 ? store.access[idx].allowed_game_types ?? null : null;
    const row: GameFeatureAccessRow = {
        user_id: input.user_id,
        role_scope: input.role_scope,
        enabled: input.enabled,
        allowed_game_types: hasExplicitAllowedTypes ? input.allowed_game_types : existingAllowed,
        granted_by: input.granted_by,
        updated_at: now,
    };
    if (idx >= 0) store.access[idx] = row;
    else store.access.push(row);
    writeLocalStore(store);
    return row;
}

export async function listAssignments(): Promise<GameAssignment[]> {
    if (await hasSupabaseGameTables()) {
        const admin = createAdminClient();
        const { data } = await admin.from("game_assignments").select("*");
        return (data ?? []) as GameAssignment[];
    }
    return readLocalStore().assignments;
}

export async function setGameAssignment(input: {
    game_id: string;
    student_id: string;
    teacher_id: string;
    is_enabled: boolean;
}): Promise<GameAssignment> {
    const now = new Date().toISOString();
    if (await hasSupabaseGameTables()) {
        const admin = createAdminClient();
        const { data, error } = await admin
            .from("game_assignments")
            .upsert(
                {
                    game_id: input.game_id,
                    student_id: input.student_id,
                    teacher_id: input.teacher_id,
                    is_enabled: input.is_enabled,
                    assigned_at: now,
                },
                { onConflict: "game_id,student_id" }
            )
            .select("*")
            .single();
        if (error) throw new Error(error.message);
        return data as GameAssignment;
    }

    const store = readLocalStore();
    const idx = store.assignments.findIndex(
        (a) => a.game_id === input.game_id && a.student_id === input.student_id
    );
    const record: GameAssignment = {
        id: idx >= 0 ? store.assignments[idx].id : `asgn-${crypto.randomUUID().slice(0, 8)}`,
        game_id: input.game_id,
        student_id: input.student_id,
        teacher_id: input.teacher_id,
        is_enabled: input.is_enabled,
        assigned_at: now,
    };
    if (idx >= 0) store.assignments[idx] = record;
    else store.assignments.push(record);
    writeLocalStore(store);
    return record;
}

export async function listSessions(studentId?: string): Promise<GameSession[]> {
    if (await hasSupabaseGameTables()) {
        const admin = createAdminClient();
        let query = admin.from("game_sessions").select("*").order("completed_at", { ascending: false });
        if (studentId) query = query.eq("student_id", studentId);
        const { data } = await query.limit(200);
        return (data ?? []) as GameSession[];
    }
    const store = readLocalStore();
    const filtered = studentId
        ? store.sessions.filter((s) => s.student_id === studentId)
        : store.sessions;
    return [...filtered].sort((a, b) => b.completed_at.localeCompare(a.completed_at));
}

export async function recordGameSession(input: {
    game_id: string;
    student_id: string;
    mode: "student" | "live";
    score: number;
    total: number;
    stars: number;
    duration_seconds: number;
}): Promise<GameSession> {
    const now = new Date().toISOString();
    if (await hasSupabaseGameTables()) {
        const admin = createAdminClient();
        const { data, error } = await admin
            .from("game_sessions")
            .insert({
                ...input,
                completed_at: now,
            })
            .select("*")
            .single();
        if (error) throw new Error(error.message);
        return data as GameSession;
    }

    const store = readLocalStore();
    const session: GameSession = {
        id: `sess-${crypto.randomUUID().slice(0, 8)}`,
        ...input,
        completed_at: now,
    };
    store.sessions.unshift(session);
    writeLocalStore(store);
    return session;
}
