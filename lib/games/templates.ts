import type { GameAssignment, LearningGame } from "./types";

export const DEFAULT_TEMPLATE_IDS = new Set<string>([
    "demo-balloon-pop-1",
    "demo-monster-sort-1",
    "demo-word-train-1",
    "demo-memory-match-1",
    "demo-frog-hopper-1",
    "demo-math-balance-1",
    "demo-match-following-1",
    "demo-abacus-master-1",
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
 * - Teachers: all default templates + only custom games created by that teacher.
 * - Admins: all default templates + all custom games.
 */
export function filterGamesForViewer(
    allGames: LearningGame[],
    assignments: GameAssignment[],
    viewer: {
        id: string;
        isAdmin: boolean;
        isTeacher: boolean;
        isStudent: boolean;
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

    // Teachers always see every default template plus their own created custom games
    return allGames.filter(
        (g) => isDefaultTemplateGame(g) || g.created_by === viewer.id
    );
}

/**
 * Splits a viewer's visible games into the two library sections:
 * - defaultTemplates: all protected built-in templates
 * - myCreatedGames: custom games created by the respective teacher (or all custom games for admin)
 */
export function partitionLibraryGames(
    games: LearningGame[],
    viewer: { id: string; isAdmin: boolean }
): {
    defaultTemplates: LearningGame[];
    myCreatedGames: LearningGame[];
} {
    const defaultTemplates: LearningGame[] = [];
    const myCreatedGames: LearningGame[] = [];

    for (const game of games) {
        if (isDefaultTemplateGame(game)) {
            defaultTemplates.push(game);
        } else if (viewer.isAdmin || game.created_by === viewer.id) {
            myCreatedGames.push(game);
        }
    }

    return { defaultTemplates, myCreatedGames };
}
