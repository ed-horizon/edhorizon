import { NextRequest, NextResponse } from "next/server";
import { getGamesViewer } from "@/lib/games/access";
import {
    createOrUpdateGame,
    isUsingLocalDemoStore,
    listAllGames,
    listAssignments,
    listSessions,
} from "@/lib/games/store";
import type { GameConfig, GameType } from "@/lib/games/types";

const VALID_TYPES: GameType[] = [
    "balloon_pop",
    "monster_sort",
    "word_train",
    "memory_match",
    "frog_hopper",
    "math_balance",
    "match_following",
];

export async function GET() {
    const viewer = await getGamesViewer();
    if (!viewer || !viewer.hasGamesAccess) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const [allGames, assignments, sessions, demoMode] = await Promise.all([
        listAllGames(),
        listAssignments(),
        listSessions(viewer.isStudent ? viewer.id : undefined),
        isUsingLocalDemoStore(),
    ]);

    if (viewer.isStudent) {
        const assignedIds = new Set(
            assignments
                .filter((a) => a.student_id === viewer.id && a.is_enabled)
                .map((a) => a.game_id)
        );
        const visibleGames = allGames.filter((g) => assignedIds.has(g.id));
        return NextResponse.json({
            games: visibleGames,
            assignments: assignments.filter((a) => a.student_id === viewer.id),
            sessions,
            demoMode,
        });
    }

    return NextResponse.json({
        games: allGames,
        assignments,
        sessions,
        demoMode,
    });
}

export async function POST(req: NextRequest) {
    const viewer = await getGamesViewer();
    if (!viewer || !viewer.hasGamesAccess || (!viewer.isAdmin && !viewer.isTeacher)) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    try {
        const body = await req.json();
        const gameType = body.game_type as GameType;
        if (!VALID_TYPES.includes(gameType)) {
            return NextResponse.json({ error: "Invalid game type" }, { status: 400 });
        }
        const title = String(body.title ?? "").trim();
        if (!title) {
            return NextResponse.json({ error: "Title is required" }, { status: 400 });
        }

        const saved = await createOrUpdateGame({
            id: typeof body.id === "string" ? body.id : undefined,
            game_type: gameType,
            title,
            description: String(body.description ?? "").trim(),
            subject: String(body.subject ?? "General").trim() || "General",
            grade_level: String(body.grade_level ?? "Grade 1-2").trim() || "Grade 1-2",
            config: (body.config ?? {}) as GameConfig,
            is_shared_template: Boolean(body.is_shared_template),
            created_by: viewer.id,
            created_by_name: viewer.fullName,
        });

        return NextResponse.json({ game: saved }, { status: 201 });
    } catch (err) {
        return NextResponse.json(
            { error: err instanceof Error ? err.message : "Failed to save game" },
            { status: 500 }
        );
    }
}
