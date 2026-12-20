import { NextRequest, NextResponse } from "next/server";
import { getGamesViewer, getVisibleStudentIdsForTeacher } from "@/lib/games/access";
import { setGameAssignment } from "@/lib/games/store";

export async function POST(req: NextRequest) {
    const viewer = await getGamesViewer();
    if (!viewer || !viewer.hasGamesAccess || (!viewer.isAdmin && !viewer.isTeacher)) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    try {
        const body = await req.json();
        const gameId = String(body.game_id ?? "").trim();
        const studentIds: string[] = Array.isArray(body.student_ids)
            ? body.student_ids.map(String)
            : body.student_id
              ? [String(body.student_id)]
              : [];
        const isEnabled = body.is_enabled !== false;

        if (!gameId || studentIds.length === 0) {
            return NextResponse.json(
                { error: "game_id and at least one student_id are required" },
                { status: 400 }
            );
        }

        const visible = await getVisibleStudentIdsForTeacher(viewer);
        if (visible !== "all") {
            const unauthorized = studentIds.filter((sid) => !visible.includes(sid));
            if (unauthorized.length > 0) {
                return NextResponse.json(
                    { error: "You can only share games with your own assigned students" },
                    { status: 403 }
                );
            }
        }

        const results = await Promise.all(
            studentIds.map((studentId) =>
                setGameAssignment({
                    game_id: gameId,
                    student_id: studentId,
                    teacher_id: viewer.id,
                    is_enabled: isEnabled,
                })
            )
        );

        return NextResponse.json({ assignments: results });
    } catch (err) {
        return NextResponse.json(
            { error: err instanceof Error ? err.message : "Failed to update assignment" },
            { status: 500 }
        );
    }
}
