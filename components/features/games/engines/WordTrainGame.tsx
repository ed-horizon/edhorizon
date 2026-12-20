"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { RotateCcw, Sparkles } from "lucide-react";
import type { WordTrainConfig } from "@/lib/games/types";
import { playCorrect, playFlip, playTrainWhistle, playWrong } from "@/lib/games/sound";

interface Tile {
    id: string;
    text: string;
}

function shuffle<T>(arr: T[]): T[] {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

interface WordTrainGameProps {
    config: WordTrainConfig;
    liveMode: boolean;
    onComplete: (result: { score: number; total: number; stars: number }) => void;
}

function buildTilesForRound(round: WordTrainConfig["rounds"][number] | undefined, roundIdx: number): Tile[] {
    if (!round) return [];
    const allParts = [...round.answerParts, ...(round.distractorParts ?? [])].map((text, i) => ({
        id: `t-${roundIdx}-${i}`,
        text,
    }));
    return shuffle(allParts);
}

export function WordTrainGame({ config, liveMode, onComplete }: WordTrainGameProps) {
    const rounds = useMemo(() => config.rounds ?? [], [config.rounds]);
    const [roundIdx, setRoundIdx] = useState(0);
    const [pool, setPool] = useState<Tile[]>(() => buildTilesForRound(rounds[0], 0));
    const [placed, setPlaced] = useState<(Tile | null)[]>(() =>
        Array(rounds[0]?.answerParts.length ?? 0).fill(null)
    );
    const [departing, setDeparting] = useState(false);
    const [shaking, setShaking] = useState(false);
    const [mistakes, setMistakes] = useState(0);
    const [feedback, setFeedback] = useState<string | null>(null);

    const currentRound = rounds[roundIdx];

    if (!currentRound) {
        return <div className="p-8 text-center text-slate-500">Add at least one round to play!</div>;
    }

    const usedIds = new Set(placed.filter(Boolean).map((t) => t!.id));

    const handlePickTile = (tile: Tile) => {
        if (departing || usedIds.has(tile.id)) return;
        const nextSlot = placed.findIndex((slot) => slot === null);
        if (nextSlot === -1) return;

        playFlip();
        const nextPlaced = [...placed];
        nextPlaced[nextSlot] = tile;
        setPlaced(nextPlaced);
        setFeedback(null);

        // Auto-check when all cars are loaded
        if (nextPlaced.every(Boolean)) {
            const isCorrect = nextPlaced.every(
                (t, idx) =>
                    t!.text.trim().toLowerCase() ===
                    currentRound.answerParts[idx].trim().toLowerCase()
            );

            if (isCorrect) {
                playTrainWhistle();
                playCorrect();
                setDeparting(true);
                setFeedback("Choo-choo! Perfect!");
                setTimeout(() => {
                    if (roundIdx + 1 < rounds.length) {
                        const nextIdx = roundIdx + 1;
                        setRoundIdx(nextIdx);
                        setPool(buildTilesForRound(rounds[nextIdx], nextIdx));
                        setPlaced(Array(rounds[nextIdx].answerParts.length).fill(null));
                        setDeparting(false);
                        setShaking(false);
                        setFeedback(null);
                    } else {
                        const stars = mistakes === 0 ? 3 : mistakes <= 2 ? 2 : 1;
                        onComplete({
                            score: rounds.length,
                            total: rounds.length,
                            stars,
                        });
                    }
                }, 1150);
            } else {
                playWrong();
                setMistakes((m) => m + 1);
                setShaking(true);
                setFeedback("Almost! Tap a train car to swap it.");
                setTimeout(() => setShaking(false), 450);
            }
        }
    };

    const handleRemoveSlot = (slotIdx: number) => {
        if (departing || !placed[slotIdx]) return;
        playFlip();
        const next = [...placed];
        next[slotIdx] = null;
        setPlaced(next);
        setFeedback(null);
    };

    const handleClear = () => {
        if (departing) return;
        setPlaced(Array(currentRound.answerParts.length).fill(null));
        setFeedback(null);
    };

    return (
        <div className="relative w-full overflow-hidden rounded-[2rem] bg-gradient-to-b from-amber-100 via-orange-50 to-emerald-100 p-5 md:p-8 shadow-xl border-4 border-white min-h-[540px] flex flex-col justify-between gap-6">
            {/* Prompt Card */}
            <div className="mx-auto w-full max-w-2xl rounded-3xl bg-white/95 p-5 shadow-lg border-2 border-amber-200 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                    {currentRound.emoji && (
                        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-4xl border border-amber-200">
                            {currentRound.emoji}
                        </div>
                    )}
                    <div>
                        <p className="text-xs font-extrabold uppercase tracking-wider text-amber-600">
                            Station {roundIdx + 1} of {rounds.length}
                            {currentRound.hint ? ` • Hint: ${currentRound.hint}` : ""}
                        </p>
                        <h2 className="text-xl md:text-2xl font-black text-slate-900 font-[var(--font-games-display)]">
                            {currentRound.prompt}
                        </h2>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={handleClear}
                        className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-slate-600 hover:bg-slate-200 active:scale-95 transition"
                        title="Clear train cars"
                    >
                        <RotateCcw className="h-5 w-5" />
                    </button>
                </div>
            </div>

            {/* Feedback pill */}
            {feedback && (
                <div className="flex justify-center">
                    <motion.span
                        key={feedback + mistakes}
                        initial={{ scale: 0.85, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-black shadow-sm ${
                            departing
                                ? "bg-emerald-500 text-white"
                                : "bg-amber-200 text-amber-900"
                        }`}
                    >
                        <Sparkles className="h-4 w-4" />
                        {feedback}
                    </motion.span>
                </div>
            )}

            {/* Animated Train on Tracks */}
            <div className="relative py-4 overflow-x-auto">
                <motion.div
                    animate={
                        departing
                            ? { x: "110%" }
                            : shaking
                              ? { x: [0, -10, 10, -8, 8, 0] }
                              : { x: 0 }
                    }
                    transition={
                        departing
                            ? { duration: 1.0, ease: "easeIn" }
                            : { duration: 0.4 }
                    }
                    className="flex items-end justify-center gap-2 min-w-max px-4"
                >
                    {/* Steam Locomotive SVG */}
                    <div className="relative shrink-0">
                        <svg viewBox="0 0 130 96" className="h-24 w-32 drop-shadow-md">
                            {/* Steam Puffs */}
                            <circle cx="96" cy="14" r="9" fill="#ffffff" opacity="0.85" />
                            <circle cx="109" cy="8" r="6" fill="#ffffff" opacity="0.7" />
                            {/* Chimney */}
                            <rect x="86" y="22" width="16" height="22" rx="3" fill="#334155" />
                            {/* Cabin */}
                            <rect x="14" y="20" width="44" height="52" rx="8" fill="#ef4444" />
                            <rect x="22" y="28" width="26" height="20" rx="5" fill="#bae6fd" />
                            <rect x="8" y="14" width="56" height="9" rx="4" fill="#fbbf24" />
                            {/* Boiler */}
                            <rect x="54" y="38" width="58" height="34" rx="10" fill="#dc2626" />
                            <rect x="64" y="46" width="38" height="8" rx="4" fill="#fbbf24" />
                            {/* Nose */}
                            <polygon points="112,52 126,72 112,72" fill="#f59e0b" />
                            {/* Wheels */}
                            <circle cx="34" cy="78" r="14" fill="#1e293b" stroke="#fbbf24" strokeWidth="4" />
                            <circle cx="74" cy="78" r="12" fill="#1e293b" stroke="#fbbf24" strokeWidth="3.5" />
                            <circle cx="102" cy="78" r="12" fill="#1e293b" stroke="#fbbf24" strokeWidth="3.5" />
                        </svg>
                    </div>

                    {/* Train Cars (Answer Slots) */}
                    {placed.map((slot, idx) => (
                        <div key={idx} className="flex items-end gap-2">
                            <div className="mb-6 h-2 w-3 rounded bg-slate-600" />
                            <button
                                type="button"
                                onClick={() => handleRemoveSlot(idx)}
                                className={`relative flex flex-col items-center justify-center rounded-2xl border-4 transition cursor-pointer ${
                                    currentRound.mode === "words"
                                        ? "min-w-[96px] px-4 h-20"
                                        : "w-16 sm:w-20 h-20"
                                } ${
                                    slot
                                        ? "bg-amber-400 border-amber-600 text-slate-900 shadow-lg hover:brightness-105"
                                        : "bg-white/80 border-dashed border-amber-400 text-amber-400"
                                }`}
                            >
                                <span className="text-xl sm:text-2xl font-black font-[var(--font-games-display)]">
                                    {slot ? slot.text : idx + 1}
                                </span>
                                {/* Car wheels */}
                                <div className="absolute -bottom-3.5 left-3 h-5 w-5 rounded-full bg-slate-800 border-2 border-amber-300" />
                                <div className="absolute -bottom-3.5 right-3 h-5 w-5 rounded-full bg-slate-800 border-2 border-amber-300" />
                            </button>
                        </div>
                    ))}
                </motion.div>

                {/* Wooden Railway Track */}
                <div className="mt-3 h-3 w-full rounded-full bg-gradient-to-r from-amber-700 via-amber-800 to-amber-700 shadow-inner" />
            </div>

            {/* Tile Dock */}
            <div className="mx-auto flex flex-wrap items-center justify-center gap-3 max-w-2xl">
                {pool.map((tile, idx) => {
                    const isUsed = usedIds.has(tile.id);
                    return (
                        <motion.button
                            key={tile.id}
                            type="button"
                            disabled={isUsed || departing}
                            onClick={() => handlePickTile(tile)}
                            whileHover={!isUsed ? { y: -4, scale: 1.05 } : undefined}
                            whileTap={!isUsed ? { scale: 0.92 } : undefined}
                            className={`relative rounded-2xl border-b-4 font-black transition cursor-pointer font-[var(--font-games-display)] ${
                                currentRound.mode === "words"
                                    ? "px-5 py-3.5 text-xl"
                                    : "h-16 w-16 text-2xl"
                            } ${
                                isUsed
                                    ? "bg-slate-200/70 border-slate-300 text-slate-400 scale-95 cursor-default"
                                    : "bg-white border-indigo-300 text-indigo-900 shadow-md hover:bg-indigo-50"
                            }`}
                        >
                            {liveMode && !isUsed && (
                                <span className="absolute -top-2 -right-2 flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 text-[11px] font-black text-white shadow">
                                    {idx + 1}
                                </span>
                            )}
                            {tile.text}
                        </motion.button>
                    );
                })}
            </div>
        </div>
    );
}
