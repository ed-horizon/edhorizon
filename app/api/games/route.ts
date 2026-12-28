import { NextRequest, NextResponse } from "next/server";
import { getGamesViewer } from "@/lib/games/access";
import {
    createOrUpdateGame,
    getGameById,
    isUsingLocalDemoStore,
    listAllGames,
    listAssignments,
    listSessions,
} from "@/lib/games/store";
import {
    filterGamesForViewer,
    isDefaultTemplateGame,
    isDefaultTemplateId,
    partitionLibraryGames,
} from "@/lib/games/templates";
import type { GameConfig, GameType } from "@/lib/games/types";

const VALID_TYPES: GameType[] = [
    "balloon_pop",
    "monster_sort",
    "word_train",
    "memory_match",
    "frog_hopper",
    "math_balance",
    "match_following",
    "abacus_master",
    "guitar_studio",
    "piano_studio",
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

    const visibleGames = filterGamesForViewer(allGames, assignments, viewer);

    if (viewer.isStudent) {
        return NextResponse.json({
            games: visibleGames,
            assignments: assignments.filter((a) => a.student_id === viewer.id),
            sessions,
            demoMode,
        });
    }

    const { defaultTemplates, myCreatedGames, teacherCreatedGames } = partitionLibraryGames(
        visibleGames,
        viewer
    );

    return NextResponse.json({
        games: visibleGames,
        defaultTemplates,
        myCreatedGames,
        teacherCreatedGames,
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
        if (
            !viewer.isAdmin &&
            viewer.isTeacher &&
            Array.isArray(viewer.allowedGameTypes) &&
            !viewer.allowedGameTypes.includes(gameType)
        ) {
            return NextResponse.json(
                { error: "This game type is not enabled for your account" },
                { status: 403 }
            );
        }
        const title = String(body.title ?? "").trim();
        if (!title) {
            return NextResponse.json({ error: "Title is required" }, { status: 400 });
        }

        let targetId: string | undefined =
            typeof body.id === "string" && body.id.trim() ? body.id.trim() : undefined;

        if (targetId) {
            if (isDefaultTemplateId(targetId)) {
                // Default templates are immutable: always save customized versions as a new custom game
                targetId = undefined;
            } else {
                const existing = await getGameById(targetId);
                if (existing) {
                    if (isDefaultTemplateGame(existing)) {
                        targetId = undefined;
                    } else if (!viewer.isAdmin && existing.created_by !== viewer.id) {
                        return NextResponse.json(
                            { error: "You can only edit your own created games" },
                            { status: 403 }
                        );
                    }
                }
            }
        }

        const saved = await createOrUpdateGame({
            id: targetId,
            game_type: gameType,
            title,
            description: String(body.description ?? "").trim(),
            subject: String(body.subject ?? "General").trim() || "General",
            grade_level: String(body.grade_level ?? "Grade 1-2").trim() || "Grade 1-2",
            config: (body.config ?? {}) as GameConfig,
            is_shared_template: false,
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
