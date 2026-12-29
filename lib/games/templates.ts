import type { GameAssignment, GameType, LearningGame } from "./types";

export const DEFAULT_TEMPLATE_IDS = new Set<string>([
    "demo-balloon-pop-1",
    "demo-monster-sort-1",
    "demo-word-train-1",
    "demo-memory-match-1",
    "demo-frog-hopper-1",
    "demo-math-balance-1",
    "demo-match-following-1",
    "demo-abacus-master-1",
    "demo-guitar-studio-1",
    "demo-piano-studio-1",
]);

/**
 * Returns true if the given game ID belongs to a built-in default template.
 */
export function isDefaultTemplateId(id: string | null | undefined): boolean {
    if (!id) return false;
    return DEFAULT_TEMPLATE_IDS.has(id) || id.startsWith("demo-");
}

/**
 * Returns true if a LearningGame record is a protected default template.
 */
export function isDefaultTemplateGame(
    game: Pick<LearningGame, "id" | "created_by" | "is_shared_template"> | null | undefined
): boolean {
    if (!game) return false;
    if (isDefaultTemplateId(game.id)) return true;
    return game.created_by === null && Boolean(game.is_shared_template);
}

/**
 * Always returns all canonical default templates alongside all custom games,
 * restoring any missing default templates without modifying or removing any
 * custom games.
 */
export function mergeWithDefaultTemplates(
    persistedGames: LearningGame[],
    canonicalTemplates: LearningGame[]
): LearningGame[] {
    const templateIds = new Set(canonicalTemplates.map((g) => g.id));
    const customGames = persistedGames
        .filter((g) => !templateIds.has(g.id) && !isDefaultTemplateId(g.id))
        .sort((a, b) => b.updated_at.localeCompare(a.updated_at));

    const protectedTemplates = canonicalTemplates.map((tpl) => ({ ...tpl }));
    return [...protectedTemplates, ...customGames];
}

/**
 * Filters the combined game list for the current viewer:
 * - Students: only games actively assigned to them.
 * - Teachers: only default templates + their own created custom games
 *   (and further restricted to `allowedGameTypes` when configured by admin).
 * - Admins: all default templates, their own creations, and all teacher-created games.
 */
export function filterGamesForViewer(
    allGames: LearningGame[],
    assignments: GameAssignment[],
    viewer: {
        id: string;
        isAdmin: boolean;
        isTeacher: boolean;
        isStudent: boolean;
        allowedGameTypes?: GameType[] | null;
    }
): LearningGame[] {
    if (viewer.isStudent) {
        const assignedIds = new Set(
            assignments
                .filter((a) => a.student_id === viewer.id && a.is_enabled)
                .map((a) => a.game_id)
        );
        return allGames.filter((g) => assignedIds.has(g.id));
    }

    if (viewer.isAdmin) {
        return allGames;
    }

    const allowed = Array.isArray(viewer.allowedGameTypes)
        ? new Set<GameType>(viewer.allowedGameTypes)
        : null;

    return allGames.filter((g) => {
        if (!isDefaultTemplateGame(g) && g.created_by !== viewer.id) {
            return false;
        }
        if (allowed && !allowed.has(g.game_type)) {
            return false;
        }
        return true;
    });
}

/**
 * Splits a viewer's visible games into the three Game Studio tabs:
 * - defaultTemplates: all protected built-in default games
 * - myCreatedGames: custom games created by the currently signed-in teacher/admin
 * - teacherCreatedGames: custom games created by other teachers
 */
export function partitionLibraryGames(
    games: LearningGame[],
    viewer: { id: string; isAdmin?: boolean }
): {
    defaultTemplates: LearningGame[];
    myCreatedGames: LearningGame[];
    teacherCreatedGames: LearningGame[];
} {
    const defaultTemplates: LearningGame[] = [];
    const myCreatedGames: LearningGame[] = [];
    const teacherCreatedGames: LearningGame[] = [];

    for (const game of games) {
        if (isDefaultTemplateGame(game)) {
            defaultTemplates.push(game);
        } else if (game.created_by === viewer.id) {
            myCreatedGames.push(game);
        } else {
            teacherCreatedGames.push(game);
        }
    }

    return { defaultTemplates, myCreatedGames, teacherCreatedGames };
}
