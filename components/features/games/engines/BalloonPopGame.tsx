"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Sparkles } from "lucide-react";
import type { BalloonPopConfig } from "@/lib/games/types";
import { playCorrect, playPop, playWrong } from "@/lib/games/sound";

interface BalloonItem {
    id: string;
    label: string;
    isCorrect: boolean;
    colorIndex: number;
    floatDelay: number;
    floatDuration: number;
    popped: boolean;
}

const BALLOON_PALETTE = [
    { body: "#ff5c7c", shine: "#ff9eb3", dark: "#e11d48" },
    { body: "#38bdf8", shine: "#bae6fd", dark: "#0284c7" },
    { body: "#fbbf24", shine: "#fef08a", dark: "#d97706" },
    { body: "#34d399", shine: "#a7f3d0", dark: "#059669" },
    { body: "#a78bfa", shine: "#ddd6fe", dark: "#7c3aed" },
    { body: "#fb923c", shine: "#fed7aa", dark: "#ea580c" },
];

function shuffle<T>(arr: T[]): T[] {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

interface BalloonPopGameProps {
    config: BalloonPopConfig;
    liveMode: boolean;
    onComplete: (result: { score: number; total: number; stars: number }) => void;
}

function buildBalloonsForRound(round: BalloonPopConfig["rounds"][number] | undefined, roundIdx: number): BalloonItem[] {
    if (!round) return [];
    return shuffle([
        ...round.correct.map((label, i) => ({
            id: `c-${roundIdx}-${i}`,
            label,
            isCorrect: true,
            colorIndex: i % BALLOON_PALETTE.length,
            floatDelay: (i % 4) * 0.25,
            floatDuration: 2.8 + (i % 3) * 0.5,
            popped: false,
        })),
        ...round.distractors.map((label, i) => ({
            id: `d-${roundIdx}-${i}`,
            label,
            isCorrect: false,
            colorIndex: (i + 2) % BALLOON_PALETTE.length,
            floatDelay: ((i + 1) % 4) * 0.3,
            floatDuration: 3.0 + (i % 3) * 0.45,
            popped: false,
        })),
    ]);
}

export function BalloonPopGame({ config, liveMode, onComplete }: BalloonPopGameProps) {
    const rounds = useMemo(() => config.rounds ?? [], [config.rounds]);
    const [roundIdx, setRoundIdx] = useState(0);
    const [balloons, setBalloons] = useState<BalloonItem[]>(() =>
        buildBalloonsForRound(rounds[0], 0)
    );
    const [wrongId, setWrongId] = useState<string | null>(null);
    const [score, setScore] = useState(0);
    const [mistakes, setMistakes] = useState(0);
    const [bannerFeedback, setBannerFeedback] = useState<string | null>(null);

    const currentRound = rounds[roundIdx];
    const totalCorrectAcrossGame = useMemo(
        () => rounds.reduce((acc, r) => acc + r.correct.length, 0),
        [rounds]
    );

    if (!currentRound) {
        return <div className="p-8 text-center text-slate-500">Add at least one round to play!</div>;
    }

    const remainingCorrect = balloons.filter((b) => b.isCorrect && !b.popped).length;

    const handleBalloonClick = (balloon: BalloonItem) => {
        if (balloon.popped) return;

        if (balloon.isCorrect) {
            playPop();
            playCorrect();
            const nextScore = score + 1;
            setScore(nextScore);
            setBannerFeedback("Awesome pop!");
            const updated = balloons.map((b) =>
                b.id === balloon.id ? { ...b, popped: true } : b
            );
            setBalloons(updated);

            const stillLeft = updated.filter((b) => b.isCorrect && !b.popped).length;
            if (stillLeft === 0) {
                setTimeout(() => {
                    if (roundIdx + 1 < rounds.length) {
                        const nextIdx = roundIdx + 1;
                        setRoundIdx(nextIdx);
                        setBalloons(buildBalloonsForRound(rounds[nextIdx], nextIdx));
                        setWrongId(null);
                        setBannerFeedback(null);
                    } else {
                        const stars =
                            mistakes <= 1 ? 3 : mistakes <= 3 ? 2 : 1;
                        onComplete({
                            score: nextScore,
                            total: Math.max(1, totalCorrectAcrossGame),
                            stars,
                        });
                    }
                }, 650);
            }
        } else {
            playWrong();
            setMistakes((m) => m + 1);
            setWrongId(balloon.id);
            setBannerFeedback("Oops! Try another balloon!");
            setTimeout(() => setWrongId(null), 500);
        }
    };

    const skyGradient =
        config.theme === "sunset"
            ? "from-orange-200 via-pink-200 to-indigo-300"
            : config.theme === "meadow"
              ? "from-emerald-200 via-teal-100 to-sky-200"
              : "from-sky-300 via-sky-200 to-cyan-100";

    return (
        <div
            className={`relative w-full overflow-hidden rounded-[2rem] bg-gradient-to-b ${skyGradient} p-5 md:p-8 shadow-xl border-4 border-white min-h-[540px] flex flex-col`}
        >
            {/* Drifting Decorative Clouds */}
            <svg
                className="pointer-events-none absolute top-6 left-6 w-28 opacity-65 text-white"
                viewBox="0 0 120 60"
                fill="currentColor"
            >
                <path d="M25 50h70a18 18 0 0 0 2-36 24 24 0 0 0-46-5A20 20 0 0 0 25 50z" />
            </svg>
            <svg
                className="pointer-events-none absolute top-14 right-10 w-36 opacity-55 text-white"
                viewBox="0 0 120 60"
                fill="currentColor"
            >
                <path d="M25 50h70a18 18 0 0 0 2-36 24 24 0 0 0-46-5A20 20 0 0 0 25 50z" />
            </svg>

            {/* Prompt Header */}
            <div className="relative z-10 mx-auto w-full max-w-2xl rounded-3xl bg-white/95 backdrop-blur px-6 py-4 shadow-lg border-2 border-sky-100 flex flex-wrap items-center justify-between gap-4">
                <div>
                    <p className="text-xs font-extrabold uppercase tracking-wider text-sky-600">
                        Round {roundIdx + 1} of {rounds.length} • {remainingCorrect} left to pop
                    </p>
                    <h2 className="text-xl md:text-2xl font-black text-slate-900 font-[var(--font-games-display)]">
                        {currentRound.prompt}
                    </h2>
                </div>

                {bannerFeedback && (
                    <motion.div
                        key={bannerFeedback + score + mistakes}
                        initial={{ scale: 0.85, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-extrabold ${
                            bannerFeedback.startsWith("Awesome")
                                ? "bg-emerald-100 text-emerald-700"
                                : "bg-amber-100 text-amber-800"
                        }`}
                    >
                        <Sparkles className="h-4 w-4" />
                        {bannerFeedback}
                    </motion.div>
                )}
            </div>

            {/* Balloons Field */}
            <div className="relative z-10 mt-8 flex-1 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-5 place-items-center py-4">
                <AnimatePresence>
                    {balloons.map((balloon, idx) => {
                        const palette = BALLOON_PALETTE[balloon.colorIndex];
                        const isWrong = wrongId === balloon.id;
                        if (balloon.popped) {
                            return (
                                <motion.div
                                    key={balloon.id}
                                    initial={{ scale: 1, opacity: 1 }}
                                    animate={{ scale: 1.7, opacity: 0 }}
                                    transition={{ duration: 0.3 }}
                                    className="h-40 w-32 flex items-center justify-center pointer-events-none"
                                >
                                    <span className="text-4xl">💥</span>
                                </motion.div>
                            );
                        }

                        return (
                            <motion.button
                                key={balloon.id}
                                type="button"
                                onClick={() => handleBalloonClick(balloon)}
                                initial={{ y: 40, opacity: 0, scale: 0.8 }}
                                animate={
                                    isWrong
                                        ? { x: [0, -10, 10, -8, 8, 0], opacity: 1, scale: 1 }
                                        : {
                                              y: [0, -12, 0],
                                              opacity: 1,
                                              scale: 1,
                                          }
                                }
                                transition={
                                    isWrong
                                        ? { duration: 0.4 }
                                        : {
                                              y: {
                                                  duration: balloon.floatDuration,
                                                  repeat: Infinity,
                                                  ease: "easeInOut",
                                                  delay: balloon.floatDelay,
                                              },
                                              opacity: { duration: 0.3 },
                                          }
                                }
                                whileHover={{ scale: 1.08 }}
                                whileTap={{ scale: 0.92 }}
                                className="group relative flex flex-col items-center focus:outline-none cursor-pointer"
                            >
                                {liveMode && (
                                    <span className="absolute -top-2 -left-1 z-20 flex h-7 w-7 items-center justify-center rounded-full bg-slate-900 text-xs font-black text-white shadow ring-2 ring-white">
                                        {idx + 1}
                                    </span>
                                )}
                                <div className="relative h-36 w-28 sm:h-40 sm:w-32 flex items-center justify-center">
                                    <svg
                                        viewBox="0 0 120 155"
                                        className="h-full w-full drop-shadow-lg"
                                    >
                                        {/* String */}
                                        <path
                                            d="M60 116 Q54 132 62 142 Q67 148 58 154"
                                            fill="none"
                                            stroke="#64748b"
                                            strokeWidth="2.5"
                                            strokeLinecap="round"
                                        />
                                        {/* Knot */}
                                        <polygon
                                            points="54,114 66,114 60,122"
                                            fill={palette.dark}
                                        />
                                        {/* Balloon Body */}
                                        <ellipse
                                            cx="60"
                                            cy="58"
                                            rx="50"
                                            ry="56"
                                            fill={palette.body}
                                        />
                                        {/* Glossy Highlight */}
                                        <ellipse
                                            cx="40"
                                            cy="34"
                                            rx="13"
                                            ry="20"
                                            transform="rotate(-22 40 34)"
                                            fill={palette.shine}
                                            opacity="0.65"
                                        />
                                    </svg>
                                    <span className="absolute inset-x-3 top-5 bottom-12 flex items-center justify-center text-center text-lg sm:text-xl font-black text-white drop-shadow-[0_2px_2px_rgba(0,0,0,0.28)] leading-tight break-words">
                                        {balloon.label}
                                    </span>
                                </div>
                            </motion.button>
                        );
                    })}
                </AnimatePresence>
            </div>
        </div>
    );
}
