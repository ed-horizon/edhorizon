import { NextRequest, NextResponse } from "next/server";
import { getAccessDirectory, getGamesViewer } from "@/lib/games/access";
import { setUserFeatureAccess } from "@/lib/games/store";
import { ALL_GAME_TYPES, type GameType } from "@/lib/games/types";

const VALID_GAME_TYPE_SET = new Set<string>(ALL_GAME_TYPES);

export async function GET() {
    const viewer = await getGamesViewer();
    if (!viewer || !viewer.hasGamesAccess || (!viewer.isAdmin && !viewer.isTeacher)) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const directory = await getAccessDirectory(viewer);
    return NextResponse.json(directory);
}

// Admin-only: enable or disable Games access (and optional per-game-type whitelist)
// for particular teachers. Students associated with an enabled teacher automatically
// inherit access to games shared with them.
export async function POST(req: NextRequest) {
    const viewer = await getGamesViewer();
    if (!viewer || !viewer.isAdmin) {
        return NextResponse.json(
            { error: "Only admins can enable or disable teacher game access" },
            { status: 403 }
        );
    }

    try {
        const body = await req.json();
        const userId = String(body.user_id ?? "").trim();
        const enabled = Boolean(body.enabled);

        if (!userId) {
            return NextResponse.json({ error: "user_id is required" }, { status: 400 });
        }

        let allowedGameTypes: GameType[] | null | undefined = undefined;
        if ("allowed_game_types" in body) {
            if (body.allowed_game_types === null) {
                allowedGameTypes = null;
            } else if (Array.isArray(body.allowed_game_types)) {
                const cleaned = Array.from(
                    new Set(
                        body.allowed_game_types
                            .map((t: unknown) => String(t))
                            .filter((t: string) => VALID_GAME_TYPE_SET.has(t))
                    )
                ) as GameType[];
                // If every game type is selected, normalize to null ("All Games")
                allowedGameTypes = cleaned.length === ALL_GAME_TYPES.length ? null : cleaned;
            } else {
                return NextResponse.json(
                    { error: "allowed_game_types must be an array of game types or null" },
                    { status: 400 }
                );
            }
        }

        const row = await setUserFeatureAccess({
            user_id: userId,
            role_scope: "teacher",
            enabled,
            allowed_game_types: allowedGameTypes,
            granted_by: viewer.id,
        });

        return NextResponse.json({ access: row });
    } catch (err) {
        return NextResponse.json(
            { error: err instanceof Error ? err.message : "Failed to update access" },
            { status: 500 }
        );
    }
}
