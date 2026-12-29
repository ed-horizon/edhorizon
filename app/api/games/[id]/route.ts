import { NextRequest, NextResponse } from "next/server";
import { getGamesViewer } from "@/lib/games/access";
import { deleteGameById, getGameById, listAssignments } from "@/lib/games/store";
import { isDefaultTemplateGame, isDefaultTemplateId } from "@/lib/games/templates";

export async function GET(
    _req: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    const viewer = await getGamesViewer();
    if (!viewer || !viewer.hasGamesAccess) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await context.params;
    const game = await getGameById(id);
    if (!game) {
        return NextResponse.json({ error: "Game not found" }, { status: 404 });
    }

    if (viewer.isStudent) {
        const assignments = await listAssignments();
        const allowed = assignments.some(
            (a) => a.game_id === id && a.student_id === viewer.id && a.is_enabled
        );
        if (!allowed) {
            return NextResponse.json({ error: "Game not assigned" }, { status: 403 });
        }
    } else if (!viewer.isAdmin && viewer.isTeacher) {
        if (!isDefaultTemplateGame(game) && game.created_by !== viewer.id) {
            return NextResponse.json(
                { error: "You can only access default templates and your own created games" },
                { status: 403 }
            );
        }
        if (
            Array.isArray(viewer.allowedGameTypes) &&
            !viewer.allowedGameTypes.includes(game.game_type)
        ) {
            return NextResponse.json(
                { error: "This game type is not enabled for your account" },
                { status: 403 }
            );
        }
    }

    return NextResponse.json({ game });
}

export async function DELETE(
    _req: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    const viewer = await getGamesViewer();
    if (!viewer || !viewer.hasGamesAccess || (!viewer.isAdmin && !viewer.isTeacher)) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await context.params;
    if (isDefaultTemplateId(id)) {
        return NextResponse.json(
            { error: "Default game templates cannot be deleted" },
            { status: 403 }
        );
    }

    const game = await getGameById(id);
    if (!game) {
        return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    if (isDefaultTemplateGame(game)) {
        return NextResponse.json(
            { error: "Default game templates cannot be deleted" },
            { status: 403 }
        );
    }
    if (!viewer.isAdmin && game.created_by !== viewer.id) {
        return NextResponse.json({ error: "You can only delete your own games" }, { status: 403 });
    }

    await deleteGameById(id);
    return NextResponse.json({ ok: true });
}
