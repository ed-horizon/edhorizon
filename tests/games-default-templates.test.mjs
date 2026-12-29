import test from "node:test";
import assert from "node:assert/strict";
import { DEMO_STARTER_GAMES } from "../lib/games/presets.ts";
import {
    DEFAULT_TEMPLATE_IDS,
    filterGamesForViewer,
    isDefaultTemplateGame,
    isDefaultTemplateId,
    mergeWithDefaultTemplates,
    partitionLibraryGames,
} from "../lib/games/templates.ts";

function makeCustomGame(overrides = {}) {
    return {
        id: overrides.id ?? "11111111-1111-4111-8111-111111111111",
        game_type: overrides.game_type ?? "balloon_pop",
        title: overrides.title ?? "My Custom Phonics Pop",
        description: "Custom teacher game",
        subject: "English",
        grade_level: "Grade 2",
        created_by: overrides.created_by ?? "teacher-a",
        created_by_name: overrides.created_by_name ?? "Teacher A",
        config: { rounds: [] },
        is_shared_template: overrides.is_shared_template ?? false,
        created_at: overrides.created_at ?? "2026-12-23T10:00:00.000Z",
        updated_at: overrides.updated_at ?? "2026-12-23T10:00:00.000Z",
    };
}

test("Default templates remain permanently available after creating multiple custom games", () => {
    const custom1 = makeCustomGame({
        id: "11111111-1111-4111-8111-111111111111",
        title: "Teacher A Custom 1",
        created_by: "teacher-a",
        updated_at: "2026-12-23T10:00:00.000Z",
    });
    const custom2 = makeCustomGame({
        id: "22222222-2222-4222-8222-222222222222",
        title: "Teacher A Custom 2",
        created_by: "teacher-a",
        updated_at: "2026-12-23T11:00:00.000Z",
    });

    // Previously, non-empty DB rows caused DEMO_STARTER_GAMES to disappear
    const merged = mergeWithDefaultTemplates([custom1, custom2], DEMO_STARTER_GAMES);
    assert.equal(merged.length, DEMO_STARTER_GAMES.length + 2);

    for (const tpl of DEMO_STARTER_GAMES) {
        const found = merged.find((g) => g.id === tpl.id);
        assert.ok(found, `Default template ${tpl.id} must remain present`);
        assert.equal(found.title, tpl.title);
    }

    const { defaultTemplates, myCreatedGames } = partitionLibraryGames(merged, {
        id: "teacher-a",
        isAdmin: false,
    });
    assert.equal(defaultTemplates.length, DEMO_STARTER_GAMES.length);
    assert.equal(myCreatedGames.length, 2);
    assert.deepEqual(
        myCreatedGames.map((g) => g.title),
        ["Teacher A Custom 2", "Teacher A Custom 1"]
    );
});

test("Restores missing default templates without deleting or modifying previously saved custom games", () => {
    const savedCustom = makeCustomGame({
        id: "33333333-3333-4333-8333-333333333333",
        title: "Existing Saved Game",
        created_by: "teacher-a",
    });

    // Simulate corrupted/partial store missing 6 of 7 templates and containing a mutated template copy
    const mutatedTemplate = {
        ...DEMO_STARTER_GAMES[0],
        title: "Corrupted Overwritten Title",
    };

    const restored = mergeWithDefaultTemplates([mutatedTemplate, savedCustom], DEMO_STARTER_GAMES);
    assert.equal(restored.length, DEMO_STARTER_GAMES.length + 1);

    const originalFirst = restored.find((g) => g.id === DEMO_STARTER_GAMES[0].id);
    assert.equal(originalFirst?.title, DEMO_STARTER_GAMES[0].title);

    const preservedCustom = restored.find((g) => g.id === savedCustom.id);
    assert.equal(preservedCustom?.title, "Existing Saved Game");
});

test("Editing and deleting custom games never affects default templates", () => {
    const custom1 = makeCustomGame({
        id: "44444444-4444-4444-8444-444444444444",
        title: "Original Title",
        created_by: "teacher-a",
    });

    // Edit custom1
    const edited = { ...custom1, title: "Edited Title", updated_at: "2026-12-23T12:00:00.000Z" };
    const afterEdit = mergeWithDefaultTemplates([edited], DEMO_STARTER_GAMES);
    assert.equal(afterEdit.filter(isDefaultTemplateGame).length, DEMO_STARTER_GAMES.length);
    assert.equal(afterEdit.find((g) => g.id === custom1.id)?.title, "Edited Title");

    // Delete custom1 -> empty persisted DB rows
    const afterDelete = mergeWithDefaultTemplates([], DEMO_STARTER_GAMES);
    assert.equal(afterDelete.length, DEMO_STARTER_GAMES.length);
    assert.equal(afterDelete.filter(isDefaultTemplateGame).length, DEMO_STARTER_GAMES.length);
});

test("Default templates are strictly identified and protected from modification/deletion", () => {
    for (const id of DEFAULT_TEMPLATE_IDS) {
        assert.equal(isDefaultTemplateId(id), true);
    }
    assert.equal(isDefaultTemplateId("demo-custom-legacy"), true);
    assert.equal(isDefaultTemplateId("11111111-1111-4111-8111-111111111111"), false);

    assert.equal(isDefaultTemplateGame(DEMO_STARTER_GAMES[0]), true);
    assert.equal(
        isDefaultTemplateGame({
            id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
            created_by: null,
            is_shared_template: true,
        }),
        true
    );
    assert.equal(isDefaultTemplateGame(makeCustomGame()), false);
});

test("Teachers only see Default Games and their own My Creations; Admins also see Teacher Created Games", () => {
    const teacherAGame = makeCustomGame({
        id: "55555555-5555-4555-8555-555555555555",
        title: "Teacher A Fractions",
        created_by: "teacher-a",
        created_by_name: "Teacher A",
    });
    const teacherBGame = makeCustomGame({
        id: "66666666-6666-4666-8666-666666666666",
        title: "Teacher B Grammar",
        created_by: "teacher-b",
        created_by_name: "Teacher B",
    });

    const allGames = mergeWithDefaultTemplates([teacherAGame, teacherBGame], DEMO_STARTER_GAMES);

    // Teacher A: ONLY Default Games + Teacher A's own games (never Teacher B's)
    const visibleA = filterGamesForViewer(allGames, [], {
        id: "teacher-a",
        isAdmin: false,
        isTeacher: true,
        isStudent: false,
    });
    const sectionsA = partitionLibraryGames(visibleA, { id: "teacher-a", isAdmin: false });
    assert.equal(sectionsA.defaultTemplates.length, DEMO_STARTER_GAMES.length);
    assert.deepEqual(
        sectionsA.myCreatedGames.map((g) => g.title),
        ["Teacher A Fractions"]
    );
    assert.equal(sectionsA.teacherCreatedGames.length, 0);

    // Teacher B: ONLY Default Games + Teacher B's own games (never Teacher A's)
    const visibleB = filterGamesForViewer(allGames, [], {
        id: "teacher-b",
        isAdmin: false,
        isTeacher: true,
        isStudent: false,
    });
    const sectionsB = partitionLibraryGames(visibleB, { id: "teacher-b", isAdmin: false });
    assert.equal(sectionsB.defaultTemplates.length, DEMO_STARTER_GAMES.length);
    assert.deepEqual(
        sectionsB.myCreatedGames.map((g) => g.title),
        ["Teacher B Grammar"]
    );
    assert.equal(sectionsB.teacherCreatedGames.length, 0);

    // Brand-new future Teacher C (0 custom games) sees only Default Games
    const visibleC = filterGamesForViewer(allGames, [], {
        id: "teacher-c-new",
        isAdmin: false,
        isTeacher: true,
        isStudent: false,
    });
    const sectionsC = partitionLibraryGames(visibleC, { id: "teacher-c-new", isAdmin: false });
    assert.equal(sectionsC.defaultTemplates.length, DEMO_STARTER_GAMES.length);
    assert.equal(sectionsC.myCreatedGames.length, 0);
    assert.equal(sectionsC.teacherCreatedGames.length, 0);

    // Admin sees Default Games + Admin's own creations + all Teacher Created Games
    const visibleAdmin = filterGamesForViewer(allGames, [], {
        id: "admin-1",
        isAdmin: true,
        isTeacher: false,
        isStudent: false,
    });
    const sectionsAdmin = partitionLibraryGames(visibleAdmin, { id: "admin-1", isAdmin: true });
    assert.equal(sectionsAdmin.defaultTemplates.length, DEMO_STARTER_GAMES.length);
    assert.equal(sectionsAdmin.myCreatedGames.length, 0);
    assert.equal(sectionsAdmin.teacherCreatedGames.length, 2);
});

test("Students only see games actively assigned to them", () => {
    const customGame = makeCustomGame({
        id: "77777777-7777-4777-8777-777777777777",
        title: "Assigned Game",
        created_by: "teacher-a",
    });
    const allGames = mergeWithDefaultTemplates([customGame], DEMO_STARTER_GAMES);
    const assignments = [
        {
            id: "a1",
            game_id: customGame.id,
            student_id: "student-1",
            teacher_id: "teacher-a",
            is_enabled: true,
            assigned_at: "2026-12-23T10:00:00.000Z",
        },
    ];

    const visibleStudent1 = filterGamesForViewer(allGames, assignments, {
        id: "student-1",
        isAdmin: false,
        isTeacher: false,
        isStudent: true,
    });
    assert.deepEqual(
        visibleStudent1.map((g) => g.id),
        [customGame.id]
    );

    const visibleStudent2 = filterGamesForViewer(allGames, assignments, {
        id: "student-2",
        isAdmin: false,
        isTeacher: false,
        isStudent: true,
    });
    assert.equal(visibleStudent2.length, 0);
});

test("Granular teacher game access restricts a guitar teacher to only guitar games and a music teacher to music games", () => {
    const guitarCustom = makeCustomGame({
        id: "88888888-8888-4888-8888-888888888888",
        game_type: "guitar_studio",
        title: "Beginner Guitar Chords",
        created_by: "guitar-teacher",
    });
    const mathCustom = makeCustomGame({
        id: "99999999-9999-4999-8999-999999999999",
        game_type: "math_balance",
        title: "Fractions Scale",
        created_by: "math-teacher",
    });
    const allGames = mergeWithDefaultTemplates([guitarCustom, mathCustom], DEMO_STARTER_GAMES);

    // Guitar-only teacher sees ONLY guitar_studio games (default + custom)
    const guitarVisible = filterGamesForViewer(allGames, [], {
        id: "guitar-teacher",
        isAdmin: false,
        isTeacher: true,
        isStudent: false,
        allowedGameTypes: ["guitar_studio"],
    });
    assert.ok(guitarVisible.length >= 2);
    assert.equal(
        guitarVisible.every((g) => g.game_type === "guitar_studio"),
        true
    );

    // Music teacher (guitar + piano) sees ONLY guitar_studio & piano_studio
    const musicVisible = filterGamesForViewer(allGames, [], {
        id: "music-teacher",
        isAdmin: false,
        isTeacher: true,
        isStudent: false,
        allowedGameTypes: ["guitar_studio", "piano_studio"],
    });
    assert.equal(
        musicVisible.every((g) => g.game_type === "guitar_studio" || g.game_type === "piano_studio"),
        true
    );
    assert.ok(musicVisible.some((g) => g.game_type === "guitar_studio"));
    assert.ok(musicVisible.some((g) => g.game_type === "piano_studio"));

    // Unrestricted teacher (allowedGameTypes: null) sees all default templates (and never other teachers' games)
    const fullVisible = filterGamesForViewer(allGames, [], {
        id: "full-teacher",
        isAdmin: false,
        isTeacher: true,
        isStudent: false,
        allowedGameTypes: null,
    });
    assert.equal(fullVisible.length, DEMO_STARTER_GAMES.length);

    // Admin always sees all games
    const adminVisible = filterGamesForViewer(allGames, [], {
        id: "admin-1",
        isAdmin: true,
        isTeacher: false,
        isStudent: false,
        allowedGameTypes: null,
    });
    assert.equal(adminVisible.length, allGames.length);
});
