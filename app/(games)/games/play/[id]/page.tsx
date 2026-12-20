import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Lock } from "lucide-react";
import { getGamesViewer } from "@/lib/games/access";
import { getGameById, listAssignments } from "@/lib/games/store";
import { GamePlayerStage } from "@/components/features/games/GamePlayerStage";

export const dynamic = "force-dynamic";

export default async function PlayGamePage({
    params,
    searchParams,
}: {
    params: Promise<{ id: string }>;
    searchParams: Promise<{ mode?: string }>;
}) {
    const viewer = await getGamesViewer();
    if (!viewer) redirect("/login");
    if (!viewer.hasGamesAccess) return null;

    const { id } = await params;
    const { mode } = await searchParams;
    const game = await getGameById(id);

    if (!game) {
        return (
            <div className="mx-auto mt-16 max-w-md rounded-3xl bg-white p-8 text-center shadow-lg">
                <h2 className="text-xl font-black text-slate-900">Game Not Found</h2>
                <Link
                    href="/games"
                    className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white"
                >
                    <ArrowLeft className="h-4 w-4" />
                    Back to Games
                </Link>
            </div>
        );
    }

    if (viewer.isStudent) {
        const assignments = await listAssignments();
        const allowed = assignments.some(
            (a) => a.game_id === id && a.student_id === viewer.id && a.is_enabled
        );
        if (!allowed) {
            return (
                <div className="mx-auto mt-16 max-w-md rounded-3xl bg-white p-8 text-center shadow-lg">
                    <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
                        <Lock className="h-7 w-7" />
                    </div>
                    <h2 className="text-xl font-black text-slate-900">Game Not Assigned</h2>
                    <p className="mt-1 text-sm font-semibold text-slate-500">
                        Ask your teacher to share this game with you!
                    </p>
                    <Link
                        href="/games"
                        className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white"
                    >
                        <ArrowLeft className="h-4 w-4" />
                        Back to My Games
                    </Link>
                </div>
            );
        }
    }

    const canManage = viewer.isAdmin || viewer.isTeacher;
    const initialLiveMode = canManage && mode === "live";

    return (
        <GamePlayerStage
            game={game}
            initialLiveMode={initialLiveMode}
            canToggleLiveMode={canManage}
            onBackHref="/games"
        />
    );
}
