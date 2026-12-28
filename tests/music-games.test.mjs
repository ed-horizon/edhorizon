import test from "node:test";
import assert from "node:assert/strict";
import { DEMO_STARTER_GAMES, STARTER_CONFIGS } from "../lib/games/presets.ts";
import {
    DEFAULT_TEMPLATE_IDS,
    isDefaultTemplateGame,
    isDefaultTemplateId,
} from "../lib/games/templates.ts";
import { GAME_TYPE_META } from "../lib/games/types.ts";

test("Guitar and Piano studio templates are registered as protected defaults", () => {
    assert.equal(isDefaultTemplateId("demo-guitar-studio-1"), true);
    assert.equal(isDefaultTemplateId("demo-piano-studio-1"), true);
    assert.equal(DEFAULT_TEMPLATE_IDS.has("demo-guitar-studio-1"), true);
    assert.equal(DEFAULT_TEMPLATE_IDS.has("demo-piano-studio-1"), true);

    const guitar = DEMO_STARTER_GAMES.find((g) => g.id === "demo-guitar-studio-1");
    const piano = DEMO_STARTER_GAMES.find((g) => g.id === "demo-piano-studio-1");
    assert.ok(guitar, "Guitar starter game must exist");
    assert.ok(piano, "Piano starter game must exist");
    assert.equal(isDefaultTemplateGame(guitar), true);
    assert.equal(isDefaultTemplateGame(piano), true);
    assert.equal(GAME_TYPE_META.guitar_studio.type, "guitar_studio");
    assert.equal(GAME_TYPE_META.piano_studio.type, "piano_studio");
});

test("Guitar starter config has valid strings, frets, and chords", () => {
    const cfg = STARTER_CONFIGS.guitar_studio;
    assert.ok(cfg.chords.length >= 5);
    assert.ok(cfg.sequence.length >= 6);
    for (const step of cfg.sequence) {
        assert.ok(step.stringIndex >= 0 && step.stringIndex <= 5, `Invalid stringIndex: ${step.stringIndex}`);
        assert.ok(step.fret >= 0 && step.fret <= 5, `Invalid fret: ${step.fret}`);
        assert.ok(step.label.trim().length > 0);
    }
});

test("Piano starter config has valid MIDI notes within C4..C6", () => {
    const cfg = STARTER_CONFIGS.piano_studio;
    assert.ok(cfg.songTitle.trim().length > 0);
    assert.ok(cfg.sequence.length >= 8);
    for (const step of cfg.sequence) {
        assert.ok(step.midi >= 60 && step.midi <= 84, `MIDI ${step.midi} out of C4..C6 keyboard range`);
    }
});
