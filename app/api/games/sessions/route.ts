import { NextRequest, NextResponse } from "next/server";
import { getGamesViewer } from "@/lib/games/access";
import { recordGameSession } from "@/lib/games/store";

export async function POST(req: NextRequest) {
    const viewer = await getGamesViewer();
    if (!viewer || !viewer.hasGamesAccess) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    try {
        const body = await req.json();
        const gameId = String(body.game_id ?? "").trim();
        if (!gameId) {
            return NextResponse.json({ error: "game_id is required" }, { status: 400 });
        }

        const session = await recordGameSession({
            game_id: gameId,
            student_id: viewer.id,
            mode: body.mode === "live" ? "live" : "student",
            score: Math.max(0, Number(body.score ?? 0)),
            total: Math.max(1, Number(body.total ?? 1)),
            stars: Math.min(3, Math.max(0, Number(body.stars ?? 0))),
            duration_seconds: Math.max(0, Number(body.duration_seconds ?? 0)),
        });

        return NextResponse.json({ session }, { status: 201 });
    } catch (err) {
        return NextResponse.json(
            { error: err instanceof Error ? err.message : "Failed to save session" },
            { status: 500 }
        );
    }
}
