import { redirect } from "next/navigation";
import { getAccessDirectory, getGamesViewer } from "@/lib/games/access";
import {
    isUsingLocalDemoStore,
    listAllGames,
    listAssignments,
    listSessions,
} from "@/lib/games/store";
import { GamesHubClient } from "@/components/features/games/GamesHubClient";

export const dynamic = "force-dynamic";

export default async function GamesHomePage() {
    const viewer = await getGamesViewer();
    if (!viewer) redirect("/login");
    if (!viewer.hasGamesAccess) return null;

    const canManage = viewer.isAdmin || viewer.isTeacher;

    const [allGames, assignments, sessions, directory, demoMode] = await Promise.all([
        listAllGames(),
        listAssignments(),
        listSessions(viewer.isStudent ? viewer.id : undefined),
        canManage
            ? getAccessDirectory(viewer)
            : Promise.resolve({ teachers: [], students: [] }),
        isUsingLocalDemoStore(),
    ]);

    const visibleGames = viewer.isStudent
        ? allGames.filter((g) =>
              assignments.some(
                  (a) => a.game_id === g.id && a.student_id === viewer.id && a.is_enabled
              )
          )
        : allGames;

    return (
        <GamesHubClient
            viewer={{
                id: viewer.id,
                fullName: viewer.fullName,
                role: viewer.role,
                isAdmin: viewer.isAdmin,
                isTeacher: viewer.isTeacher,
                isStudent: viewer.isStudent,
            }}
            initialGames={visibleGames}
            initialAssignments={assignments}
            initialSessions={sessions}
            initialTeachers={directory.teachers}
            initialStudents={directory.students}
            demoMode={demoMode}
        />
    );
}
