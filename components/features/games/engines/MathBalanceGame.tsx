"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Sparkles } from "lucide-react";
import type { MathBalanceBlock, MathBalanceConfig } from "@/lib/games/types";
import { playCorrect, playFlip, playWrong } from "@/lib/games/sound";

const BLOCK_COLORS = [
    {
        bg: "from-sky-400 to-blue-500",
        border: "border-sky-300",
        badge: "bg-sky-700",
        text: "text-white",
    },
    {
        bg: "from-amber-300 to-amber-400",
        border: "border-amber-200",
        badge: "bg-amber-700",
        text: "text-amber-950",
    },
    {
        bg: "from-[#ff8b6b] to-[#f26444]",
        border: "border-rose-200",
        badge: "bg-rose-700",
        text: "text-white",
    },
    {
        bg: "from-emerald-400 to-teal-500",
        border: "border-emerald-200",
        badge: "bg-emerald-700",
        text: "text-white",
    },
    {
        bg: "from-violet-400 to-purple-500",
        border: "border-violet-200",
        badge: "bg-violet-700",
        text: "text-white",
    },
    {
        bg: "from-pink-400 to-rose-500",
        border: "border-pink-200",
        badge: "bg-pink-700",
        text: "text-white",
    },
];

interface MathBalanceGameProps {
    config: MathBalanceConfig;
    liveMode: boolean;
    onComplete: (result: { score: number; total: number; stars: number }) => void;
}

export function MathBalanceGame({ config, liveMode, onComplete }: MathBalanceGameProps) {
    const rounds = useMemo(() => config.rounds ?? [], [config.rounds]);
    const [roundIdx, setRoundIdx] = useState(0);
    const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
    const [solved, setSolved] = useState(false);
    const [mistakes, setMistakes] = useState(0);
    const [feedback, setFeedback] = useState<string | null>(null);

    const currentRound = rounds[roundIdx];

    if (!currentRound) {
        return (
            <div className="p-8 text-center text-zinc-500">
                Add at least one balance round to play!
            </div>
        );
    }

    const leftSum = currentRound.leftBlocks.reduce((s, b) => s + Number(b.value || 0), 0);
    const rightFixedSum = currentRound.rightFixedBlocks.reduce(
        (s, b) => s + Number(b.value || 0),
        0
    );
    const pickedBlock: MathBalanceBlock | null =
        selectedIdx !== null ? currentRound.choices[selectedIdx] ?? null : null;
    const rightTotal = rightFixedSum + (pickedBlock ? Number(pickedBlock.value || 0) : 0);

    // Real-physics tilt angle: negative = left heavier, positive = right heavier, 0 = balanced
    const diff = rightTotal - leftSum;
    const maxRef = Math.max(Math.abs(leftSum), 1);
    const normalized = Math.max(-1, Math.min(1, diff / maxRef));
    const tiltDeg = Math.abs(diff) < 0.001 ? 0 : normalized * 14;
    const needleDeg = tiltDeg * 2.6;

    const handlePickChoice = (idx: number) => {
        if (solved) return;
        playFlip();
        setSelectedIdx(idx);

        const candidate = currentRound.choices[idx];
        const nextRight = rightFixedSum + Number(candidate.value || 0);
        const delta = nextRight - leftSum;

        if (Math.abs(delta) < 0.001) {
            playCorrect();
            setSolved(true);
            setFeedback("Perfectly balanced! ✨");
            setTimeout(() => {
                if (roundIdx + 1 < rounds.length) {
                    setRoundIdx((r) => r + 1);
                    setSelectedIdx(null);
                    setSolved(false);
                    setFeedback(null);
                } else {
                    const stars = mistakes === 0 ? 3 : mistakes <= 2 ? 2 : 1;
                    onComplete({
                        score: Math.max(0, rounds.length - Math.min(mistakes, rounds.length)),
                        total: rounds.length,
                        stars,
                    });
                }
            }, 1050);
        } else {
            playWrong();
            setMistakes((m) => m + 1);
            setFeedback(
                delta < 0
                    ? "A bit too light — try a bigger block!"
                    : "Whoa, too heavy — try a smaller block!"
            );
        }
    };

    const theme = config.theme ?? "classic";
    const beamFill =
        theme === "seesaw"
            ? "from-emerald-400 to-teal-500"
            : theme === "rocket"
              ? "from-indigo-500 to-violet-600"
              : "from-[#e8b882] to-[#cf9458]";

    return (
        <div className="relative w-full overflow-hidden rounded-[2.25rem] games-glass-strong p-5 sm:p-8 min-h-[540px] flex flex-col justify-between gap-6">
            {/* Top Prompt Pill */}
            <div className="flex flex-col items-center gap-2.5 text-center">
                <div className="inline-flex flex-wrap items-center justify-center gap-3 rounded-full bg-white/95 px-6 py-3 shadow-md border border-white">
                    <span className="rounded-full bg-zinc-100 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                        Round {roundIdx + 1} of {rounds.length}
                    </span>
                    <h2 className="text-lg sm:text-2xl font-bold tracking-tight text-zinc-900">
                        {currentRound.prompt}
                    </h2>
                </div>

                <div className="h-8 flex items-center justify-center">
                    {feedback && (
                        <motion.span
                            key={feedback + mistakes + String(solved)}
                            initial={{ scale: 0.88, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1 text-xs sm:text-sm font-bold shadow-xs ${
                                solved
                                    ? "bg-emerald-500 text-white"
                                    : "bg-amber-100 text-amber-900 border border-amber-200"
                            }`}
                        >
                            <Sparkles className="h-3.5 w-3.5" />
                            {feedback}
                        </motion.span>
                    )}
                </div>
            </div>

            {/* REAL-PHYSICS BALANCE SCALE */}
            <div className="relative mx-auto w-full max-w-2xl py-6 flex flex-col items-center justify-center">
                {/* Rotating Beam + Pans */}
                <div className="relative w-full max-w-[540px] h-52 flex items-center justify-center">
                    <motion.div
                        animate={{ rotate: tiltDeg }}
                        transition={{ type: "spring", stiffness: 120, damping: 12 }}
                        className="relative w-full flex items-center justify-between"
                    >
                        {/* Left Pan Assembly */}
                        <motion.div
                            animate={{ rotate: -tiltDeg }}
                            transition={{ type: "spring", stiffness: 120, damping: 12 }}
                            className="relative -mt-20 flex flex-col items-center w-40 sm:w-44"
                        >
                            <div className="flex items-end justify-center gap-2 min-h-[76px] pb-1.5">
                                {currentRound.leftBlocks.map((b, i) => (
                                    <div
                                        key={i}
                                        className="relative flex flex-col items-center justify-center rounded-2xl bg-gradient-to-br from-sky-400 to-blue-500 border-2 border-sky-200 px-4 py-3 min-w-[68px] text-white shadow-lg"
                                    >
                                        <span className="text-2xl sm:text-3xl font-black leading-none font-[var(--font-games-display)]">
                                            {b.label}
                                        </span>
                                        {currentRound.showDots &&
                                            b.value > 0 &&
                                            b.value <= 15 &&
                                            Number.isInteger(b.value) && (
                                                <div className="mt-1.5 flex flex-wrap justify-center gap-0.5 max-w-[46px]">
                                                    {Array.from({ length: b.value }).map((_, d) => (
                                                        <span
                                                            key={d}
                                                            className="h-1.5 w-1.5 rounded-full bg-white/75"
                                                        />
                                                    ))}
                                                </div>
                                            )}
                                    </div>
                                ))}
                            </div>
                            {/* Pan Bowl */}
                            <div className="h-4 w-36 sm:w-40 rounded-b-full bg-gradient-to-b from-[#faf6f0] to-[#dfd3c3] border-2 border-[#c9b79f] shadow-md" />
                            <div className="h-3 w-2 bg-[#c9b79f]" />
                        </motion.div>

                        {/* Right Pan Assembly */}
                        <motion.div
                            animate={{ rotate: -tiltDeg }}
                            transition={{ type: "spring", stiffness: 120, damping: 12 }}
                            className="relative -mt-20 flex flex-col items-center w-40 sm:w-44"
                        >
                            <div className="flex items-end justify-center gap-2 min-h-[76px] pb-1.5">
                                {currentRound.rightFixedBlocks.map((b, i) => (
                                    <div
                                        key={i}
                                        className="flex items-center justify-center rounded-2xl bg-gradient-to-br from-[#ff8b6b] to-[#f26444] border-2 border-rose-200 px-3.5 py-3 min-w-[60px] text-white shadow-lg"
                                    >
                                        <span className="text-xl sm:text-2xl font-black leading-none font-[var(--font-games-display)]">
                                            {b.label}
                                        </span>
                                    </div>
                                ))}

                                {/* Drop / Answer Slot */}
                                {pickedBlock ? (
                                    <motion.button
                                        key={pickedBlock.label}
                                        type="button"
                                        onClick={() => !solved && setSelectedIdx(null)}
                                        initial={{ scale: 0.6, y: -24 }}
                                        animate={{ scale: 1, y: 0 }}
                                        className={`flex items-center justify-center rounded-2xl border-2 px-3.5 py-3 min-w-[60px] shadow-lg cursor-pointer ${
                                            solved
                                                ? "bg-gradient-to-br from-emerald-400 to-teal-500 border-emerald-200 text-white ring-4 ring-emerald-200/70"
                                                : "bg-gradient-to-br from-amber-300 to-orange-400 border-amber-200 text-zinc-900"
                                        }`}
                                        title="Click to remove"
                                    >
                                        <span className="text-xl sm:text-2xl font-black leading-none font-[var(--font-games-display)]">
                                            {pickedBlock.label}
                                        </span>
                                    </motion.button>
                                ) : (
                                    <div className="flex h-[56px] min-w-[60px] items-center justify-center rounded-2xl border-2 border-dashed border-[#f27449]/60 bg-white/75 text-2xl font-black text-[#f27449]">
                                        ?
                                    </div>
                                )}
                            </div>
                            {/* Pan Bowl */}
                            <div className="h-4 w-36 sm:w-40 rounded-b-full bg-gradient-to-b from-[#faf6f0] to-[#dfd3c3] border-2 border-[#c9b79f] shadow-md" />
                            <div className="h-3 w-2 bg-[#c9b79f]" />
                        </motion.div>

                        {/* Horizontal Beam Bar */}
                        <div
                            className={`pointer-events-none absolute left-10 right-10 bottom-4 h-3.5 rounded-full bg-gradient-to-r ${beamFill} shadow-md`}
                        />
                    </motion.div>

                    {/* Center Fulcrum Stand + Dial */}
                    <div className="pointer-events-none absolute bottom-1 flex flex-col items-center">
                        <div
                            className={`relative z-10 flex h-14 w-14 items-center justify-center rounded-full border-4 shadow-lg transition-colors ${
                                solved
                                    ? "bg-emerald-50 border-emerald-400 ring-4 ring-emerald-200/70"
                                    : "bg-[#fffaf3] border-[#d6a46d]"
                            }`}
                        >
                            {/* Dial Tick Marks */}
                            <span className="absolute top-1.5 h-2 w-0.5 rounded-full bg-emerald-500" />
                            {/* Swinging Needle */}
                            <motion.div
                                animate={{ rotate: needleDeg }}
                                transition={{ type: "spring", stiffness: 140, damping: 14 }}
                                className="h-5 w-1 origin-bottom rounded-full bg-[#f27449] -mt-2"
                            />
                            <span className="absolute h-2.5 w-2.5 rounded-full bg-zinc-800" />
                        </div>
                        <div className="-mt-2 h-10 w-8 rounded-t-lg bg-gradient-to-b from-[#dfae78] to-[#c48b4f] shadow" />
                        <div className="h-4 w-28 rounded-full bg-gradient-to-b from-[#e8be8b] to-[#c48b4f] shadow-md" />
                    </div>
                </div>
            </div>

            {/* Choice Blocks Tray */}
            <div className="mx-auto flex flex-wrap items-center justify-center gap-3.5 rounded-3xl bg-white/80 backdrop-blur px-5 py-4 border border-white shadow-sm">
                {currentRound.choices.map((choice, idx) => {
                    const style = BLOCK_COLORS[idx % BLOCK_COLORS.length];
                    const isPicked = selectedIdx === idx;
                    return (
                        <motion.button
                            key={`${roundIdx}-${idx}`}
                            type="button"
                            disabled={solved}
                            onClick={() => handlePickChoice(idx)}
                            whileHover={!solved ? { y: -6, scale: 1.06 } : undefined}
                            whileTap={!solved ? { scale: 0.94 } : undefined}
                            className={`relative flex min-w-[68px] h-16 px-4 items-center justify-center rounded-2xl bg-gradient-to-br ${style.bg} border-2 ${style.border} ${style.text} shadow-md transition cursor-pointer ${
                                isPicked ? "ring-4 ring-[#f27449]/40 -translate-y-1.5 shadow-xl" : ""
                            }`}
                        >
                            {liveMode && (
                                <span
                                    className={`absolute -top-2 -right-2 flex h-6 w-6 items-center justify-center rounded-full ${style.badge} text-[11px] font-black text-white shadow ring-2 ring-white`}
                                >
                                    {idx + 1}
                                </span>
                            )}
                            <span className="text-xl sm:text-2xl font-black font-[var(--font-games-display)]">
                                {choice.label}
                            </span>
                        </motion.button>
                    );
                })}
            </div>
        </div>
    );
}
