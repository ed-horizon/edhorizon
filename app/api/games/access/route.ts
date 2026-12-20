import { NextRequest, NextResponse } from "next/server";
import { getAccessDirectory, getGamesViewer } from "@/lib/games/access";
import { setUserFeatureAccess } from "@/lib/games/store";

export async function GET() {
    const viewer = await getGamesViewer();
    if (!viewer || !viewer.hasGamesAccess || (!viewer.isAdmin && !viewer.isTeacher)) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const directory = await getAccessDirectory(viewer);
    return NextResponse.json(directory);
}

// Admin-only: enable or disable Games access for particular teachers.
// Students associated with an enabled teacher automatically inherit access.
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

        const row = await setUserFeatureAccess({
            user_id: userId,
            role_scope: "teacher",
            enabled,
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
