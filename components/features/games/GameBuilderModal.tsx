"use client";

import { useState } from "react";
import { Plus, Save, Sparkles, Trash2, Wand2, X } from "lucide-react";
import { toast } from "sonner";
import {
    GAME_TYPE_META,
    GAME_TYPES_LIST,
    type AbacusConfig,
    type BalloonPopConfig,
    type FrogHopperConfig,
    type GameConfig,
    type GameType,
    type GuitarStudioConfig,
    type LearningGame,
    type MatchFollowingConfig,
    type MathBalanceBlock,
    type MathBalanceConfig,
    type MemoryMatchConfig,
    type MonsterCategory,
    type MonsterSortConfig,
    type PianoStudioConfig,
    type WordTrainConfig,
} from "@/lib/games/types";
import { GUITAR_CHORDS, GUITAR_STRINGS, midiToNoteName } from "@/lib/games/music-audio";
import { normalizeAbacusConfig } from "@/lib/games/abacus";
import { STARTER_CONFIGS } from "@/lib/games/presets";
import { isDefaultTemplateGame } from "@/lib/games/templates";

interface GameBuilderModalProps {
    initialGame?: LearningGame | null;
    defaultType?: GameType;
    allowedGameTypes?: GameType[] | null;
    forceCopy?: boolean;
    onClose: () => void;
    onSaved: (game: LearningGame, launchImmediately?: boolean) => void;
}

function cloneConfig<T>(cfg: T): T {
    return JSON.parse(JSON.stringify(cfg)) as T;
}

export function GameBuilderModal({
    initialGame,
    defaultType = "balloon_pop",
    allowedGameTypes = null,
    forceCopy = false,
    onClose,
    onSaved,
}: GameBuilderModalProps) {
    const selectableGameTypes = Array.isArray(allowedGameTypes)
        ? GAME_TYPES_LIST.filter((item) => allowedGameTypes.includes(item.type))
        : GAME_TYPES_LIST;
    const effectiveDefaultType: GameType =
        Array.isArray(allowedGameTypes) && !allowedGameTypes.includes(defaultType)
            ? selectableGameTypes[0]?.type ?? defaultType
            : defaultType;
    const isEditingExisting = Boolean(
        initialGame && !forceCopy && !isDefaultTemplateGame(initialGame)
    );
    const [gameType, setGameType] = useState<GameType>(
        initialGame?.game_type ?? effectiveDefaultType
    );
    const [title, setTitle] = useState(
        initialGame
            ? isEditingExisting
                ? initialGame.title
                : `${initialGame.title} (My Copy)`
            : ""
    );
    const description = initialGame?.description ?? "";
    const [subject, setSubject] = useState(initialGame?.subject ?? "English");
    const [gradeLevel, setGradeLevel] = useState(initialGame?.grade_level ?? "Grade 1-2");
    const [isSharedTemplate, setIsSharedTemplate] = useState(
        isEditingExisting ? Boolean(initialGame?.is_shared_template) : false
    );
    const [config, setConfig] = useState<GameConfig>(() =>
        cloneConfig(initialGame?.config ?? STARTER_CONFIGS[effectiveDefaultType])
    );
    const [saving, setSaving] = useState(false);

    const handleChangeType = (nextType: GameType) => {
        setGameType(nextType);
        setConfig(cloneConfig(STARTER_CONFIGS[nextType]));
        const isDefaultSubject =
            subject === "English" ||
            subject === "Abacus" ||
            subject === "Music · Guitar" ||
            subject === "Music · Piano";
        if (isDefaultSubject) {
            if (nextType === "abacus_master") setSubject("Abacus");
            else if (nextType === "guitar_studio") setSubject("Music · Guitar");
            else if (nextType === "piano_studio") setSubject("Music · Piano");
        }
    };

    const handleLoadStarter = () => {
        setConfig(cloneConfig(STARTER_CONFIGS[gameType]));
        toast.info(`Loaded starter ${GAME_TYPE_META[gameType].shortName} content`);
    };

    const handleSave = async (launchImmediately = false) => {
        const finalTitle = title.trim() || `My ${GAME_TYPE_META[gameType].shortName} Game`;
        setSaving(true);
        try {
            const res = await fetch("/api/games", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    id: isEditingExisting ? initialGame?.id : undefined,
                    game_type: gameType,
                    title: finalTitle,
                    description:
                        description.trim() || GAME_TYPE_META[gameType].tagline,
                    subject: subject.trim() || "General",
                    grade_level: gradeLevel.trim() || "Grade 1-2",
                    is_shared_template: isSharedTemplate,
                    config,
                }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || "Could not save game");
            toast.success(isEditingExisting ? "Game updated!" : "Game created!");
            onSaved(data.game as LearningGame, launchImmediately);
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Failed to save");
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/35 backdrop-blur-md p-3 sm:p-6">
            <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-[2.25rem] bg-[#f8f7fa]/95 backdrop-blur-2xl shadow-2xl border-2 border-white">
                {/* Header */}
                <div className="flex items-center justify-between border-b border-white/80 px-6 py-4 bg-white/60">
                    <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-full games-orb text-xl">
                            {GAME_TYPE_META[gameType].emoji}
                        </div>
                        <div>
                            <h2 className="text-lg font-bold tracking-tight text-zinc-900">
                                {isEditingExisting ? "Edit Reusable Game" : "Create & Pre-Fill Game"}
                            </h2>
                            <p className="text-xs font-medium text-zinc-500">
                                Pre-fill once, reuse in live classes or assign to any student
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-zinc-500 hover:bg-zinc-100 shadow-xs cursor-pointer"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                {/* Scrollable Body */}
                <div className="flex-1 overflow-y-auto p-6 space-y-6">
                    {/* 1. Pick Game Template */}
                    {!isEditingExisting && (
                        <div>
                            <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2.5">
                                1. Choose Game Template
                            </label>
                            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                                {selectableGameTypes.map((item) => {
                                    const active = gameType === item.type;
                                    return (
                                        <button
                                            key={item.type}
                                            type="button"
                                            onClick={() => handleChangeType(item.type)}
                                            className={`flex flex-col items-center rounded-2xl border-2 p-3 text-center transition cursor-pointer ${
                                                active
                                                    ? "border-indigo-500 bg-indigo-50 shadow-sm"
                                                    : "border-slate-100 bg-slate-50/70 hover:border-slate-200"
                                            }`}
                                        >
                                            <span className="text-2xl mb-1">{item.emoji}</span>
                                            <span className="text-xs font-black text-slate-800">
                                                {item.shortName}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {/* 2. Basic Info */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-3xl bg-slate-50 p-4 border border-slate-100">
                        <div className="sm:col-span-3">
                            <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-1">
                                Game Title
                            </label>
                            <input
                                type="text"
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                placeholder={`e.g. Week 4 ${GAME_TYPE_META[gameType].shortName}`}
                                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-900 focus:border-indigo-400 focus:outline-none"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-1">
                                Subject
                            </label>
                            <input
                                type="text"
                                value={subject}
                                onChange={(e) => setSubject(e.target.value)}
                                placeholder="English, Math, Science..."
                                className="w-full rounded-2xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold focus:border-indigo-400 focus:outline-none"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-1">
                                Grade / Level
                            </label>
                            <input
                                type="text"
                                value={gradeLevel}
                                onChange={(e) => setGradeLevel(e.target.value)}
                                placeholder="Grade 1-2"
                                className="w-full rounded-2xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold focus:border-indigo-400 focus:outline-none"
                            />
                        </div>
                        <div className="flex items-end">
                            <label className="flex items-center gap-2.5 rounded-2xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 cursor-pointer w-full">
                                <input
                                    type="checkbox"
                                    checked={isSharedTemplate}
                                    onChange={(e) => setIsSharedTemplate(e.target.checked)}
                                    className="h-4 w-4 rounded accent-indigo-600"
                                />
                                Reusable in Teacher Library
                            </label>
                        </div>
                    </div>

                    {/* 3. Dynamic Pre-Fill Editor */}
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <label className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                                2. Pre-Fill Game Content ({GAME_TYPE_META[gameType].name})
                            </label>
                            <button
                                type="button"
                                onClick={handleLoadStarter}
                                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 px-3 py-1.5 text-xs font-extrabold text-amber-800 hover:bg-amber-100 transition cursor-pointer"
                            >
                                <Wand2 className="h-3.5 w-3.5" />
                                Load Starter Example
                            </button>
                        </div>

                        {gameType === "balloon_pop" && (
                            <BalloonPopEditor
                                config={config as BalloonPopConfig}
                                onChange={setConfig}
                            />
                        )}
                        {gameType === "monster_sort" && (
                            <MonsterSortEditor
                                config={config as MonsterSortConfig}
                                onChange={setConfig}
                            />
                        )}
                        {gameType === "word_train" && (
                            <WordTrainEditor
                                config={config as WordTrainConfig}
                                onChange={setConfig}
                            />
                        )}
                        {gameType === "memory_match" && (
                            <MemoryMatchEditor
                                config={config as MemoryMatchConfig}
                                onChange={setConfig}
                            />
                        )}
                        {gameType === "frog_hopper" && (
                            <FrogHopperEditor
                                config={config as FrogHopperConfig}
                                onChange={setConfig}
                            />
                        )}
                        {gameType === "math_balance" && (
                            <MathBalanceEditor
                                config={config as MathBalanceConfig}
                                onChange={setConfig}
                            />
                        )}
                        {gameType === "match_following" && (
                            <MatchFollowingEditor
                                config={config as MatchFollowingConfig}
                                onChange={setConfig}
                            />
                        )}
                        {gameType === "abacus_master" && (
                            <AbacusEditor
                                config={config as AbacusConfig}
                                onChange={setConfig}
                            />
                        )}
                        {gameType === "guitar_studio" && (
                            <GuitarStudioEditor
                                config={config as GuitarStudioConfig}
                                onChange={setConfig}
                            />
                        )}
                        {gameType === "piano_studio" && (
                            <PianoStudioEditor
                                config={config as PianoStudioConfig}
                                onChange={setConfig}
                            />
                        )}
                    </div>
                </div>

                {/* Footer */}
                <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 bg-slate-50/80 px-6 py-4">
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-2xl px-4 py-2.5 text-sm font-bold text-slate-600 hover:bg-slate-200/70 transition cursor-pointer"
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleSave(false)}
                        className="inline-flex items-center gap-2 rounded-2xl bg-slate-900 px-5 py-2.5 text-sm font-extrabold text-white hover:bg-slate-800 active:scale-95 transition cursor-pointer"
                    >
                        <Save className="h-4 w-4" />
                        {saving ? "Saving..." : "Save to Library"}
                    </button>
                    <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleSave(true)}
                        className="inline-flex items-center gap-2 rounded-full bg-[#f27449] px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-[#f27449]/25 hover:brightness-105 active:scale-95 transition cursor-pointer"
                    >
                        <Sparkles className="h-4 w-4" />
                        Save &amp; Play Now
                    </button>
                </div>
            </div>
        </div>
    );
}

/* ---------- Individual Lightweight Pre-Fill Editors ---------- */

function BalloonPopEditor({
    config,
    onChange,
}: {
    config: BalloonPopConfig;
    onChange: (next: BalloonPopConfig) => void;
}) {
    const rounds = config.rounds ?? [];

    const updateRound = (idx: number, patch: Partial<BalloonPopConfig["rounds"][number]>) => {
        const next = rounds.map((r, i) => (i === idx ? { ...r, ...patch } : r));
        onChange({ ...config, rounds: next });
    };

    const addRound = () => {
        onChange({
            ...config,
            rounds: [
                ...rounds,
                {
                    id: `bp-${Date.now()}`,
                    prompt: "Pop the matching words!",
                    correct: ["Cat", "Bat"],
                    distractors: ["Dog", "Sun"],
                },
            ],
        });
    };

    const removeRound = (idx: number) => {
        onChange({ ...config, rounds: rounds.filter((_, i) => i !== idx) });
    };

    return (
        <div className="space-y-3">
            <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-600">Sky Theme:</span>
                {(["sky", "sunset", "meadow"] as const).map((theme) => (
                    <button
                        key={theme}
                        type="button"
                        onClick={() => onChange({ ...config, theme })}
                        className={`rounded-full px-3 py-1 text-xs font-extrabold capitalize cursor-pointer ${
                            (config.theme ?? "sky") === theme
                                ? "bg-sky-600 text-white"
                                : "bg-slate-100 text-slate-600"
                        }`}
                    >
                        {theme}
                    </button>
                ))}
            </div>

            {rounds.map((round, idx) => (
                <div
                    key={round.id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3"
                >
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-black uppercase tracking-wider text-sky-600">
                            Round {idx + 1}
                        </span>
                        {rounds.length > 1 && (
                            <button
                                type="button"
                                onClick={() => removeRound(idx)}
                                className="text-rose-500 hover:text-rose-700 cursor-pointer"
                            >
                                <Trash2 className="h-4 w-4" />
                            </button>
                        )}
                    </div>
                    <input
                        type="text"
                        value={round.prompt}
                        onChange={(e) =>
                            updateRound(idx, {
                                prompt: e.target.value,
                                speakText: e.target.value,
                            })
                        }
                        placeholder="Prompt shown at top (e.g. Pop all even numbers)"
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className="block text-[11px] font-extrabold text-emerald-700 mb-1">
                                Correct Balloons (comma separated)
                            </label>
                            <input
                                type="text"
                                value={round.correct.join(", ")}
                                onChange={(e) =>
                                    updateRound(idx, {
                                        correct: e.target.value
                                            .split(",")
                                            .map((s) => s.trim())
                                            .filter(Boolean),
                                    })
                                }
                                className="w-full rounded-xl border border-emerald-200 bg-emerald-50/40 px-3 py-2 text-sm font-semibold"
                            />
                        </div>
                        <div>
                            <label className="block text-[11px] font-extrabold text-rose-700 mb-1">
                                Wrong / Distractor Balloons (comma separated)
                            </label>
                            <input
                                type="text"
                                value={round.distractors.join(", ")}
                                onChange={(e) =>
                                    updateRound(idx, {
                                        distractors: e.target.value
                                            .split(",")
                                            .map((s) => s.trim())
                                            .filter(Boolean),
                                    })
                                }
                                className="w-full rounded-xl border border-rose-200 bg-rose-50/40 px-3 py-2 text-sm font-semibold"
                            />
                        </div>
                    </div>
                </div>
            ))}

            <button
                type="button"
                onClick={addRound}
                className="inline-flex items-center gap-1.5 rounded-xl border-2 border-dashed border-sky-300 px-4 py-2 text-xs font-extrabold text-sky-700 hover:bg-sky-50 cursor-pointer"
            >
                <Plus className="h-4 w-4" />
                Add Another Round
            </button>
        </div>
    );
}

function MonsterSortEditor({
    config,
    onChange,
}: {
    config: MonsterSortConfig;
    onChange: (next: MonsterSortConfig) => void;
}) {
    const categories = config.categories ?? [];
    const items = config.items ?? [];
    const colors: MonsterCategory["color"][] = ["mint", "coral", "sky", "amber"];

    const updateCat = (idx: number, label: string) => {
        const next = categories.map((c, i) => (i === idx ? { ...c, label } : c));
        onChange({ ...config, categories: next });
    };

    const addCat = () => {
        if (categories.length >= 4) return;
        const id = `cat-${Date.now()}`;
        onChange({
            ...config,
            categories: [
                ...categories,
                { id, label: `Group ${categories.length + 1}`, color: colors[categories.length % 4] },
            ],
        });
    };

    const updateItem = (
        idx: number,
        patch: Partial<MonsterSortConfig["items"][number]>
    ) => {
        onChange({
            ...config,
            items: items.map((it, i) => (i === idx ? { ...it, ...patch } : it)),
        });
    };

    const addItem = () => {
        onChange({
            ...config,
            items: [
                ...items,
                {
                    id: `item-${Date.now()}`,
                    label: "New Word",
                    emoji: "⭐",
                    categoryId: categories[0]?.id ?? "",
                },
            ],
        });
    };

    return (
        <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                    <span className="text-xs font-black uppercase tracking-wider text-emerald-700">
                        Monster Buckets (2–4)
                    </span>
                    {categories.length < 4 && (
                        <button
                            type="button"
                            onClick={addCat}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-extrabold text-emerald-700 cursor-pointer"
                        >
                            <Plus className="h-3.5 w-3.5" /> Add Monster
                        </button>
                    )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {categories.map((cat, idx) => (
                        <div key={cat.id} className="flex items-center gap-2">
                            <span className="text-xs font-black uppercase text-slate-400 w-12">
                                {cat.color}
                            </span>
                            <input
                                type="text"
                                value={cat.label}
                                onChange={(e) => updateCat(idx, e.target.value)}
                                className="flex-1 rounded-xl border border-slate-200 px-3 py-1.5 text-sm font-bold"
                            />
                        </div>
                    ))}
                </div>
            </div>

            <div className="space-y-2">
                <span className="text-xs font-black uppercase tracking-wider text-slate-500">
                    Cards to Sort
                </span>
                {items.map((item, idx) => (
                    <div
                        key={item.id}
                        className="grid grid-cols-12 gap-2 items-center rounded-xl border border-slate-200 bg-white p-2.5"
                    >
                        <input
                            type="text"
                            value={item.emoji ?? ""}
                            onChange={(e) => updateItem(idx, { emoji: e.target.value })}
                            placeholder="😀"
                            className="col-span-2 rounded-lg border border-slate-200 px-2 py-1.5 text-center text-base"
                        />
                        <input
                            type="text"
                            value={item.label}
                            onChange={(e) => updateItem(idx, { label: e.target.value })}
                            placeholder="Word or number"
                            className="col-span-5 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-bold"
                        />
                        <select
                            value={item.categoryId}
                            onChange={(e) => updateItem(idx, { categoryId: e.target.value })}
                            className="col-span-4 rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-bold bg-slate-50"
                        >
                            {categories.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.label}
                                </option>
                            ))}
                        </select>
                        <button
                            type="button"
                            onClick={() =>
                                onChange({
                                    ...config,
                                    items: items.filter((_, i) => i !== idx),
                                })
                            }
                            className="col-span-1 flex justify-center text-rose-500 hover:text-rose-700 cursor-pointer"
                        >
                            <Trash2 className="h-4 w-4" />
                        </button>
                    </div>
                ))}
                <button
                    type="button"
                    onClick={addItem}
                    className="inline-flex items-center gap-1.5 rounded-xl border-2 border-dashed border-emerald-300 px-4 py-2 text-xs font-extrabold text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                >
                    <Plus className="h-4 w-4" /> Add Card
                </button>
            </div>
        </div>
    );
}

function WordTrainEditor({
    config,
    onChange,
}: {
    config: WordTrainConfig;
    onChange: (next: WordTrainConfig) => void;
}) {
    const rounds = config.rounds ?? [];

    const updateRound = (idx: number, patch: Partial<WordTrainConfig["rounds"][number]>) => {
        onChange({
            ...config,
            rounds: rounds.map((r, i) => (i === idx ? { ...r, ...patch } : r)),
        });
    };

    const addRound = () => {
        onChange({
            ...config,
            rounds: [
                ...rounds,
                {
                    id: `wt-${Date.now()}`,
                    prompt: "Spell the word!",
                    emoji: "⭐",
                    mode: "letters",
                    answerParts: ["S", "T", "A", "R"],
                    distractorParts: ["P"],
                },
            ],
        });
    };

    return (
        <div className="space-y-3">
            {rounds.map((round, idx) => (
                <div
                    key={round.id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3"
                >
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-black uppercase tracking-wider text-amber-700">
                            Station {idx + 1}
                        </span>
                        <div className="flex items-center gap-2">
                            <select
                                value={round.mode}
                                onChange={(e) =>
                                    updateRound(idx, {
                                        mode: e.target.value === "words" ? "words" : "letters",
                                    })
                                }
                                className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-bold bg-amber-50"
                            >
                                <option value="letters">Spell a Word (Letters)</option>
                                <option value="words">Build a Sentence (Words)</option>
                            </select>
                            {rounds.length > 1 && (
                                <button
                                    type="button"
                                    onClick={() =>
                                        onChange({
                                            ...config,
                                            rounds: rounds.filter((_, i) => i !== idx),
                                        })
                                    }
                                    className="text-rose-500 cursor-pointer"
                                >
                                    <Trash2 className="h-4 w-4" />
                                </button>
                            )}
                        </div>
                    </div>

                    <div className="grid grid-cols-12 gap-2.5">
                        <input
                            type="text"
                            value={round.emoji ?? ""}
                            onChange={(e) => updateRound(idx, { emoji: e.target.value })}
                            placeholder="☀️"
                            className="col-span-2 rounded-xl border border-slate-200 px-2 py-2 text-center text-lg"
                        />
                        <input
                            type="text"
                            value={round.prompt}
                            onChange={(e) =>
                                updateRound(idx, {
                                    prompt: e.target.value,
                                    speakText: e.target.value,
                                })
                            }
                            placeholder="Clue / Prompt for the kid"
                            className="col-span-10 rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
                        />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className="block text-[11px] font-extrabold text-amber-800 mb-1">
                                {round.mode === "letters"
                                    ? "Target Word (e.g. FROG)"
                                    : "Target Sentence (space separated)"}
                            </label>
                            <input
                                type="text"
                                value={
                                    round.mode === "letters"
                                        ? round.answerParts.join("")
                                        : round.answerParts.join(" ")
                                }
                                onChange={(e) => {
                                    const raw = e.target.value;
                                    const parts =
                                        round.mode === "letters"
                                            ? raw
                                                  .replace(/\s+/g, "")
                                                  .toUpperCase()
                                                  .split("")
                                                  .filter(Boolean)
                                            : raw.split(/\s+/).filter(Boolean);
                                    updateRound(idx, { answerParts: parts });
                                }}
                                className="w-full rounded-xl border border-amber-200 bg-amber-50/40 px-3 py-2 text-sm font-bold"
                            />
                        </div>
                        <div>
                            <label className="block text-[11px] font-extrabold text-slate-500 mb-1">
                                Extra Trick Tiles (optional, comma separated)
                            </label>
                            <input
                                type="text"
                                value={(round.distractorParts ?? []).join(", ")}
                                onChange={(e) =>
                                    updateRound(idx, {
                                        distractorParts: e.target.value
                                            .split(",")
                                            .map((s) => s.trim())
                                            .filter(Boolean),
                                    })
                                }
                                placeholder="e.g. M, P"
                                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold"
                            />
                        </div>
                    </div>
                </div>
            ))}

            <button
                type="button"
                onClick={addRound}
                className="inline-flex items-center gap-1.5 rounded-xl border-2 border-dashed border-amber-300 px-4 py-2 text-xs font-extrabold text-amber-800 hover:bg-amber-50 cursor-pointer"
            >
                <Plus className="h-4 w-4" /> Add Train Station
            </button>
        </div>
    );
}

function MemoryMatchEditor({
    config,
    onChange,
}: {
    config: MemoryMatchConfig;
    onChange: (next: MemoryMatchConfig) => void;
}) {
    const pairs = config.pairs ?? [];

    const updatePair = (idx: number, patch: Partial<MemoryMatchConfig["pairs"][number]>) => {
        onChange({
            ...config,
            pairs: pairs.map((p, i) => (i === idx ? { ...p, ...patch } : p)),
        });
    };

    const addPair = () => {
        if (pairs.length >= 8) return;
        onChange({
            ...config,
            pairs: [
                ...pairs,
                { id: `mm-${Date.now()}`, left: "2 + 3", leftEmoji: "➕", right: "5", rightEmoji: "5️⃣" },
            ],
        });
    };

    return (
        <div className="space-y-2.5">
            {pairs.map((pair, idx) => (
                <div
                    key={pair.id}
                    className="grid grid-cols-12 gap-2 items-center rounded-xl border border-slate-200 bg-white p-2.5"
                >
                    <input
                        type="text"
                        value={pair.leftEmoji ?? ""}
                        onChange={(e) => updatePair(idx, { leftEmoji: e.target.value })}
                        placeholder="🔥"
                        className="col-span-1 rounded-lg border border-slate-200 px-1 py-1.5 text-center"
                    />
                    <input
                        type="text"
                        value={pair.left}
                        onChange={(e) => updatePair(idx, { left: e.target.value })}
                        placeholder="Card A"
                        className="col-span-4 rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm font-bold"
                    />
                    <span className="col-span-1 text-center text-xs font-black text-violet-500">
                        ↔
                    </span>
                    <input
                        type="text"
                        value={pair.rightEmoji ?? ""}
                        onChange={(e) => updatePair(idx, { rightEmoji: e.target.value })}
                        placeholder="❄️"
                        className="col-span-1 rounded-lg border border-slate-200 px-1 py-1.5 text-center"
                    />
                    <input
                        type="text"
                        value={pair.right}
                        onChange={(e) => updatePair(idx, { right: e.target.value })}
                        placeholder="Card B"
                        className="col-span-4 rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm font-bold"
                    />
                    <button
                        type="button"
                        onClick={() =>
                            onChange({
                                ...config,
                                pairs: pairs.filter((_, i) => i !== idx),
                            })
                        }
                        className="col-span-1 flex justify-center text-rose-500 cursor-pointer"
                    >
                        <Trash2 className="h-4 w-4" />
                    </button>
                </div>
            ))}
            {pairs.length < 8 && (
                <button
                    type="button"
                    onClick={addPair}
                    className="inline-flex items-center gap-1.5 rounded-xl border-2 border-dashed border-violet-300 px-4 py-2 text-xs font-extrabold text-violet-700 hover:bg-violet-50 cursor-pointer"
                >
                    <Plus className="h-4 w-4" /> Add Matching Pair (up to 8)
                </button>
            )}
        </div>
    );
}

function FrogHopperEditor({
    config,
    onChange,
}: {
    config: FrogHopperConfig;
    onChange: (next: FrogHopperConfig) => void;
}) {
    const questions = config.questions ?? [];

    const updateQ = (idx: number, patch: Partial<FrogHopperConfig["questions"][number]>) => {
        onChange({
            ...config,
            questions: questions.map((q, i) => (i === idx ? { ...q, ...patch } : q)),
        });
    };

    const addQ = () => {
        onChange({
            ...config,
            questions: [
                ...questions,
                {
                    id: `fh-${Date.now()}`,
                    prompt: "What is 5 + 3?",
                    emoji: "🐸",
                    options: ["7", "8", "9", "6"],
                    correctIndex: 1,
                },
            ],
        });
    };

    return (
        <div className="space-y-3">
            {questions.map((q, idx) => (
                <div
                    key={q.id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3"
                >
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-black uppercase tracking-wider text-emerald-700">
                            Lily Pad {idx + 1}
                        </span>
                        {questions.length > 1 && (
                            <button
                                type="button"
                                onClick={() =>
                                    onChange({
                                        ...config,
                                        questions: questions.filter((_, i) => i !== idx),
                                    })
                                }
                                className="text-rose-500 cursor-pointer"
                            >
                                <Trash2 className="h-4 w-4" />
                            </button>
                        )}
                    </div>
                    <div className="grid grid-cols-12 gap-2">
                        <input
                            type="text"
                            value={q.emoji ?? ""}
                            onChange={(e) => updateQ(idx, { emoji: e.target.value })}
                            placeholder="🐸"
                            className="col-span-2 rounded-xl border border-slate-200 px-2 py-2 text-center"
                        />
                        <input
                            type="text"
                            value={q.prompt}
                            onChange={(e) =>
                                updateQ(idx, {
                                    prompt: e.target.value,
                                    speakText: e.target.value,
                                })
                            }
                            placeholder="Question..."
                            className="col-span-10 rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
                        />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                        {q.options.map((opt, oIdx) => (
                            <div key={oIdx} className="flex items-center gap-1.5">
                                <input
                                    type="radio"
                                    name={`correct-${q.id}`}
                                    checked={q.correctIndex === oIdx}
                                    onChange={() => updateQ(idx, { correctIndex: oIdx })}
                                    className="h-4 w-4 accent-emerald-600 cursor-pointer"
                                    title="Mark as correct answer"
                                />
                                <input
                                    type="text"
                                    value={opt}
                                    onChange={(e) => {
                                        const nextOpts = [...q.options];
                                        nextOpts[oIdx] = e.target.value;
                                        updateQ(idx, { options: nextOpts });
                                    }}
                                    className={`flex-1 rounded-xl border px-3 py-1.5 text-sm font-semibold ${
                                        q.correctIndex === oIdx
                                            ? "border-emerald-400 bg-emerald-50/50"
                                            : "border-slate-200"
                                    }`}
                                />
                            </div>
                        ))}
                    </div>
                </div>
            ))}
            <button
                type="button"
                onClick={addQ}
                className="inline-flex items-center gap-1.5 rounded-xl border-2 border-dashed border-emerald-300 px-4 py-2 text-xs font-extrabold text-emerald-700 hover:bg-emerald-50 cursor-pointer"
            >
                <Plus className="h-4 w-4" /> Add Lily Pad Question
            </button>
        </div>
    );
}

function parseBalanceToken(raw: string): MathBalanceBlock {
    const trimmed = raw.trim();
    // Support explicit label:value syntax like "1 kg:1000" or "6 × 4:24"
    if (trimmed.includes(":")) {
        const [labelPart, valPart] = trimmed.split(":");
        const num = Number(valPart?.trim());
        return { label: labelPart.trim(), value: Number.isFinite(num) ? num : 0 };
    }
    // Support simple fractions like "1/4"
    const fracMatch = trimmed.match(/^(-?\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/);
    if (fracMatch) {
        const denom = Number(fracMatch[2]);
        return { label: trimmed, value: denom ? Number(fracMatch[1]) / denom : 0 };
    }
    const num = Number(trimmed.replace(/[^0-9.-]/g, ""));
    return { label: trimmed, value: Number.isFinite(num) ? num : 0 };
}

function formatBalanceToken(b: MathBalanceBlock): string {
    const plain = Number(b.label);
    if (Number.isFinite(plain) && plain === b.value) return b.label;
    const fracMatch = b.label.match(/^(-?\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/);
    if (fracMatch && Math.abs(Number(fracMatch[1]) / Number(fracMatch[2]) - b.value) < 0.0001) {
        return b.label;
    }
    return `${b.label}:${b.value}`;
}

function MathBalanceEditor({
    config,
    onChange,
}: {
    config: MathBalanceConfig;
    onChange: (next: MathBalanceConfig) => void;
}) {
    const rounds = config.rounds ?? [];

    const updateRound = (
        idx: number,
        patch: Partial<MathBalanceConfig["rounds"][number]>
    ) => {
        onChange({
            ...config,
            rounds: rounds.map((r, i) => (i === idx ? { ...r, ...patch } : r)),
        });
    };

    const addRound = () => {
        onChange({
            ...config,
            rounds: [
                ...rounds,
                {
                    id: `mb-${Date.now()}`,
                    prompt: "Make both sides equal! 10 = 6 + ?",
                    leftBlocks: [{ label: "10", value: 10 }],
                    rightFixedBlocks: [{ label: "6", value: 6 }],
                    choices: [
                        { label: "2", value: 2 },
                        { label: "3", value: 3 },
                        { label: "4", value: 4 },
                        { label: "5", value: 5 },
                    ],
                    showDots: true,
                },
            ],
        });
    };

    return (
        <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-600">Scale Theme:</span>
                    {(["classic", "seesaw", "rocket"] as const).map((theme) => (
                        <button
                            key={theme}
                            type="button"
                            onClick={() => onChange({ ...config, theme })}
                            className={`rounded-full px-3 py-1 text-xs font-extrabold capitalize cursor-pointer ${
                                (config.theme ?? "classic") === theme
                                    ? "bg-zinc-900 text-white"
                                    : "bg-slate-100 text-slate-600"
                            }`}
                        >
                            {theme}
                        </button>
                    ))}
                </div>
                <span className="text-[11px] font-medium text-slate-500">
                    Tip: Enter numbers, fractions (<code>1/2</code>), or <code>Label:Value</code> (e.g.{" "}
                    <code>1 kg:1000</code>)
                </span>
            </div>

            {rounds.map((round, idx) => (
                <div
                    key={round.id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3"
                >
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-black uppercase tracking-wider text-sky-700">
                            Balance Round {idx + 1}
                        </span>
                        <div className="flex items-center gap-3">
                            <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={Boolean(round.showDots)}
                                    onChange={(e) =>
                                        updateRound(idx, { showDots: e.target.checked })
                                    }
                                    className="accent-sky-600"
                                />
                                Show counting dots
                            </label>
                            {rounds.length > 1 && (
                                <button
                                    type="button"
                                    onClick={() =>
                                        onChange({
                                            ...config,
                                            rounds: rounds.filter((_, i) => i !== idx),
                                        })
                                    }
                                    className="text-rose-500 cursor-pointer"
                                >
                                    <Trash2 className="h-4 w-4" />
                                </button>
                            )}
                        </div>
                    </div>

                    <input
                        type="text"
                        value={round.prompt}
                        onChange={(e) => updateRound(idx, { prompt: e.target.value })}
                        placeholder="Prompt (e.g. Make both sides equal! 12 = 7 + ?)"
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div>
                            <label className="block text-[11px] font-extrabold text-sky-700 mb-1">
                                Left Pan (comma separated)
                            </label>
                            <input
                                type="text"
                                defaultValue={round.leftBlocks.map(formatBalanceToken).join(", ")}
                                onBlur={(e) =>
                                    updateRound(idx, {
                                        leftBlocks: e.target.value
                                            .split(",")
                                            .map((s) => s.trim())
                                            .filter(Boolean)
                                            .map(parseBalanceToken),
                                    })
                                }
                                placeholder="e.g. 12 or 6 × 4:24"
                                className="w-full rounded-xl border border-sky-200 bg-sky-50/40 px-3 py-2 text-sm font-semibold"
                            />
                        </div>
                        <div>
                            <label className="block text-[11px] font-extrabold text-rose-700 mb-1">
                                Right Pan Fixed (optional)
                            </label>
                            <input
                                type="text"
                                defaultValue={round.rightFixedBlocks
                                    .map(formatBalanceToken)
                                    .join(", ")}
                                onBlur={(e) =>
                                    updateRound(idx, {
                                        rightFixedBlocks: e.target.value
                                            .split(",")
                                            .map((s) => s.trim())
                                            .filter(Boolean)
                                            .map(parseBalanceToken),
                                    })
                                }
                                placeholder="e.g. 7 (or leave empty)"
                                className="w-full rounded-xl border border-rose-200 bg-rose-50/40 px-3 py-2 text-sm font-semibold"
                            />
                        </div>
                        <div>
                            <label className="block text-[11px] font-extrabold text-emerald-700 mb-1">
                                Choice Blocks (comma separated)
                            </label>
                            <input
                                type="text"
                                defaultValue={round.choices.map(formatBalanceToken).join(", ")}
                                onBlur={(e) =>
                                    updateRound(idx, {
                                        choices: e.target.value
                                            .split(",")
                                            .map((s) => s.trim())
                                            .filter(Boolean)
                                            .map(parseBalanceToken),
                                    })
                                }
                                placeholder="e.g. 3, 4, 5, 6, 8"
                                className="w-full rounded-xl border border-emerald-200 bg-emerald-50/40 px-3 py-2 text-sm font-semibold"
                            />
                        </div>
                    </div>
                </div>
            ))}

            <button
                type="button"
                onClick={addRound}
                className="inline-flex items-center gap-1.5 rounded-xl border-2 border-dashed border-sky-300 px-4 py-2 text-xs font-extrabold text-sky-700 hover:bg-sky-50 cursor-pointer"
            >
                <Plus className="h-4 w-4" /> Add Balance Round
            </button>
        </div>
    );
}

function MatchFollowingEditor({
    config,
    onChange,
}: {
    config: MatchFollowingConfig;
    onChange: (next: MatchFollowingConfig) => void;
}) {
    const pairs = config.pairs ?? [];

    const updatePair = (
        idx: number,
        patch: Partial<MatchFollowingConfig["pairs"][number]>
    ) => {
        onChange({
            ...config,
            pairs: pairs.map((p, i) => (i === idx ? { ...p, ...patch } : p)),
        });
    };

    const addPair = () => {
        if (pairs.length >= 8) return;
        onChange({
            ...config,
            pairs: [
                ...pairs,
                {
                    id: `mf-${Date.now()}`,
                    left: "New Item",
                    leftEmoji: "✨",
                    right: "Match",
                    rightEmoji: "🎯",
                },
            ],
        });
    };

    return (
        <div className="space-y-3">
            <input
                type="text"
                value={config.prompt ?? ""}
                onChange={(e) => onChange({ ...config, prompt: e.target.value })}
                placeholder="Instruction shown at top (e.g. Match each animal to its home!)"
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-bold"
            />

            {pairs.map((pair, idx) => (
                <div
                    key={pair.id}
                    className="grid grid-cols-12 gap-2 items-center rounded-xl border border-slate-200 bg-white p-2.5"
                >
                    <input
                        type="text"
                        value={pair.leftEmoji ?? ""}
                        onChange={(e) => updatePair(idx, { leftEmoji: e.target.value })}
                        placeholder="🧮"
                        className="col-span-1 rounded-lg border border-slate-200 px-1 py-1.5 text-center"
                    />
                    <input
                        type="text"
                        value={pair.left}
                        onChange={(e) => updatePair(idx, { left: e.target.value })}
                        placeholder="Left column item"
                        className="col-span-4 rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm font-bold"
                    />
                    <span className="col-span-1 text-center text-xs font-black text-rose-500">
                        🔗
                    </span>
                    <input
                        type="text"
                        value={pair.rightEmoji ?? ""}
                        onChange={(e) => updatePair(idx, { rightEmoji: e.target.value })}
                        placeholder="✨"
                        className="col-span-1 rounded-lg border border-slate-200 px-1 py-1.5 text-center"
                    />
                    <input
                        type="text"
                        value={pair.right}
                        onChange={(e) => updatePair(idx, { right: e.target.value })}
                        placeholder="Matching right item"
                        className="col-span-4 rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm font-bold"
                    />
                    <button
                        type="button"
                        onClick={() =>
                            onChange({
                                ...config,
                                pairs: pairs.filter((_, i) => i !== idx),
                            })
                        }
                        className="col-span-1 flex justify-center text-rose-500 cursor-pointer"
                    >
                        <Trash2 className="h-4 w-4" />
                    </button>
                </div>
            ))}

            {pairs.length < 8 && (
                <button
                    type="button"
                    onClick={addPair}
                    className="inline-flex items-center gap-1.5 rounded-xl border-2 border-dashed border-rose-300 px-4 py-2 text-xs font-extrabold text-rose-700 hover:bg-rose-50 cursor-pointer"
                >
                    <Plus className="h-4 w-4" /> Add Matching Pair (up to 8)
                </button>
            )}
        </div>
    );
}

function OptionRow<T extends string | number | boolean>({
    label,
    options,
    isActive,
    onPick,
}: {
    label: string;
    options: { value: T; text: string }[];
    isActive: (value: T) => boolean;
    onPick: (value: T) => void;
}) {
    return (
        <div className="space-y-1.5">
            <span className="block text-xs font-bold text-slate-600">{label}</span>
            <div className="flex flex-wrap gap-2">
                {options.map((o) => (
                    <button
                        key={String(o.value)}
                        type="button"
                        aria-pressed={isActive(o.value)}
                        onClick={() => onPick(o.value)}
                        className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold cursor-pointer ${
                            isActive(o.value)
                                ? "bg-zinc-900 text-white"
                                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                        }`}
                    >
                        {o.text}
                    </button>
                ))}
            </div>
        </div>
    );
}

function AbacusEditor({
    config: rawConfig,
    onChange,
}: {
    config: AbacusConfig;
    onChange: (next: AbacusConfig) => void;
}) {
    const config = normalizeAbacusConfig(rawConfig);
    const set = (patch: Partial<AbacusConfig>) => onChange({ ...config, ...patch });

    return (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-5">
            <p className="text-xs font-semibold text-slate-500">
                No questions to type. Pick the settings and new sums are made every time the game is played.
            </p>
            <OptionRow
                label="Activities (choose one or more)"
                options={[
                    { value: "read", text: "Read beads" },
                    { value: "build", text: "Build number" },
                    { value: "calculate", text: "Calculate" },
                    { value: "flash", text: "Flash sums" },
                ]}
                isActive={(m) => config.modes.includes(m)}
                onPick={(m) => {
                    const next = config.modes.includes(m)
                        ? config.modes.filter((x) => x !== m)
                        : [...config.modes, m];
                    if (next.length > 0) set({ modes: next });
                }}
            />
            <OptionRow
                label="Sum level"
                options={[
                    { value: "direct", text: "Direct beads" },
                    { value: "five", text: "5-friends" },
                    { value: "ten", text: "10-friends" },
                    { value: "mixed", text: "Mixed friends" },
                ]}
                isActive={(v) => config.level === v}
                onPick={(level) => set({ level })}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <OptionRow
                    label="Digits in each number"
                    options={([1, 2, 3] as const).map((n) => ({ value: n, text: String(n) }))}
                    isActive={(v) => config.digits === v}
                    onPick={(digits) => set({ digits })}
                />
                <OptionRow
                    label="Numbers in each sum"
                    options={[2, 3, 4, 5].map((n) => ({ value: n, text: String(n) }))}
                    isActive={(v) => config.termsPerSum === v}
                    onPick={(termsPerSum) => set({ termsPerSum })}
                />
                <OptionRow
                    label="Questions per activity"
                    options={[3, 5, 10].map((n) => ({ value: n, text: String(n) }))}
                    isActive={(v) => config.questionsPerMode === v}
                    onPick={(questionsPerMode) => set({ questionsPerMode })}
                />
                <OptionRow
                    label="Flash speed"
                    options={[
                        { value: 2500, text: "Slow" },
                        { value: 1500, text: "Medium" },
                        { value: 800, text: "Fast" },
                    ]}
                    isActive={(v) => config.flashSpeedMs === v}
                    onPick={(flashSpeedMs) => set({ flashSpeedMs })}
                />
                <OptionRow
                    label="Sum type"
                    options={[
                        { value: false, text: "Add only" },
                        { value: true, text: "Add & subtract" },
                    ]}
                    isActive={(v) => config.allowSubtraction === v}
                    onPick={(allowSubtraction) => set({ allowSubtraction })}
                />
                <OptionRow
                    label="Beginner help (show digits under rods)"
                    options={[
                        { value: false, text: "Off" },
                        { value: true, text: "On" },
                    ]}
                    isActive={(v) => config.showRodValues === v}
                    onPick={(showRodValues) => set({ showRodValues })}
                />
            </div>
        </div>
    );
}

function GuitarStudioEditor({
    config,
    onChange,
}: {
    config: GuitarStudioConfig;
    onChange: (next: GuitarStudioConfig) => void;
}) {
    const allChordNames = Object.keys(GUITAR_CHORDS);
    const activeChords = config.chords ?? ["C", "G", "D", "Em", "Am"];
    const sequence = config.sequence ?? [];

    const toggleChord = (name: string) => {
        const next = activeChords.includes(name)
            ? activeChords.filter((c) => c !== name)
            : [...activeChords, name];
        onChange({ ...config, chords: next.length ? next : ["C"] });
    };

    const updateStep = (
        idx: number,
        patch: Partial<GuitarStudioConfig["sequence"][number]>
    ) => {
        onChange({
            ...config,
            sequence: sequence.map((s, i) => (i === idx ? { ...s, ...patch } : s)),
        });
    };

    const addStep = () => {
        onChange({
            ...config,
            sequence: [
                ...sequence,
                {
                    id: `gs-${Date.now()}`,
                    label: "High e (String 1 Open)",
                    stringIndex: 0,
                    fret: 0,
                },
            ],
        });
    };

    return (
        <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5">
                <span className="text-xs font-black uppercase tracking-wider text-amber-700">
                    Chords to Show in Live Teach Bar
                </span>
                <div className="flex flex-wrap gap-2">
                    {allChordNames.map((name) => {
                        const on = activeChords.includes(name);
                        return (
                            <button
                                key={name}
                                type="button"
                                onClick={() => toggleChord(name)}
                                className={`rounded-full px-3.5 py-1 text-xs font-extrabold transition cursor-pointer ${
                                    on
                                        ? "bg-amber-600 text-white"
                                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                                }`}
                            >
                                {name}
                            </button>
                        );
                    })}
                </div>
            </div>

            <div className="space-y-2">
                <span className="text-xs font-black uppercase tracking-wider text-slate-500">
                    Follow-the-Glow Drill Steps
                </span>
                {sequence.map((step, idx) => (
                    <div
                        key={step.id}
                        className="grid grid-cols-12 gap-2 items-center rounded-xl border border-slate-200 bg-white p-2.5"
                    >
                        <input
                            type="text"
                            value={step.label}
                            onChange={(e) => updateStep(idx, { label: e.target.value })}
                            placeholder="Step label"
                            className="col-span-5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm font-bold"
                        />
                        <select
                            value={step.stringIndex}
                            onChange={(e) =>
                                updateStep(idx, { stringIndex: Number(e.target.value) })
                            }
                            className="col-span-3 rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-bold bg-slate-50"
                        >
                            {GUITAR_STRINGS.map((s) => (
                                <option key={s.index} value={s.index}>
                                    String {s.stringNumber} ({s.name})
                                </option>
                            ))}
                        </select>
                        <select
                            value={step.fret}
                            onChange={(e) => updateStep(idx, { fret: Number(e.target.value) })}
                            className="col-span-3 rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-bold bg-slate-50"
                        >
                            {[0, 1, 2, 3, 4, 5].map((f) => (
                                <option key={f} value={f}>
                                    {f === 0 ? "Open (0)" : `Fret ${f}`}
                                </option>
                            ))}
                        </select>
                        <button
                            type="button"
                            onClick={() =>
                                onChange({
                                    ...config,
                                    sequence: sequence.filter((_, i) => i !== idx),
                                })
                            }
                            className="col-span-1 flex justify-center text-rose-500 cursor-pointer"
                        >
                            <Trash2 className="h-4 w-4" />
                        </button>
                    </div>
                ))}
                <button
                    type="button"
                    onClick={addStep}
                    className="inline-flex items-center gap-1.5 rounded-xl border-2 border-dashed border-amber-300 px-4 py-2 text-xs font-extrabold text-amber-800 hover:bg-amber-50 cursor-pointer"
                >
                    <Plus className="h-4 w-4" /> Add Guitar Note Step
                </button>
            </div>
        </div>
    );
}

const PIANO_NOTE_OPTIONS = Array.from({ length: 25 }, (_, i) => 60 + i);

function PianoStudioEditor({
    config,
    onChange,
}: {
    config: PianoStudioConfig;
    onChange: (next: PianoStudioConfig) => void;
}) {
    const sequence = config.sequence ?? [];

    const updateStep = (
        idx: number,
        patch: Partial<PianoStudioConfig["sequence"][number]>
    ) => {
        onChange({
            ...config,
            sequence: sequence.map((s, i) => (i === idx ? { ...s, ...patch } : s)),
        });
    };

    const addStep = () => {
        onChange({
            ...config,
            sequence: [...sequence, { id: `ps-${Date.now()}`, midi: 60, lyric: "" }],
        });
    };

    return (
        <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-white p-4">
                <div>
                    <label className="block text-[11px] font-extrabold text-indigo-700 mb-1">
                        Song / Exercise Title
                    </label>
                    <input
                        type="text"
                        value={config.songTitle ?? ""}
                        onChange={(e) => onChange({ ...config, songTitle: e.target.value })}
                        placeholder="e.g. Twinkle Twinkle Little Star"
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
                    />
                </div>
                <div>
                    <label className="block text-[11px] font-extrabold text-indigo-700 mb-1">
                        Default Key Labels
                    </label>
                    <select
                        value={config.labelStyle ?? "letters"}
                        onChange={(e) =>
                            onChange({
                                ...config,
                                labelStyle: e.target.value as PianoStudioConfig["labelStyle"],
                            })
                        }
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold bg-slate-50"
                    >
                        <option value="letters">C D E (Western)</option>
                        <option value="solfege">Do Re Mi (Solfege)</option>
                        <option value="sargam">Sa Re Ga (Indian Classical)</option>
                    </select>
                </div>
            </div>

            <div className="space-y-2">
                <span className="text-xs font-black uppercase tracking-wider text-slate-500">
                    Melody Notes (Follow-the-Glow Sequence)
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {sequence.map((step, idx) => (
                        <div
                            key={step.id}
                            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-2"
                        >
                            <span className="text-[11px] font-black text-slate-400 w-5 text-center">
                                {idx + 1}
                            </span>
                            <select
                                value={step.midi}
                                onChange={(e) =>
                                    updateStep(idx, { midi: Number(e.target.value) })
                                }
                                className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-bold bg-indigo-50/60"
                            >
                                {PIANO_NOTE_OPTIONS.map((m) => (
                                    <option key={m} value={m}>
                                        {midiToNoteName(m)}
                                    </option>
                                ))}
                            </select>
                            <input
                                type="text"
                                value={step.lyric ?? ""}
                                onChange={(e) => updateStep(idx, { lyric: e.target.value })}
                                placeholder="Lyric (optional)"
                                className="flex-1 min-w-0 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold"
                            />
                            <button
                                type="button"
                                onClick={() =>
                                    onChange({
                                        ...config,
                                        sequence: sequence.filter((_, i) => i !== idx),
                                    })
                                }
                                className="text-rose-500 cursor-pointer"
                            >
                                <Trash2 className="h-4 w-4" />
                            </button>
                        </div>
                    ))}
                </div>
                <button
                    type="button"
                    onClick={addStep}
                    className="inline-flex items-center gap-1.5 rounded-xl border-2 border-dashed border-indigo-300 px-4 py-2 text-xs font-extrabold text-indigo-700 hover:bg-indigo-50 cursor-pointer"
                >
                    <Plus className="h-4 w-4" /> Add Melody Note
                </button>
            </div>
        </div>
    );
}
