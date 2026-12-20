"use client";

import { useEffect } from "react";
import { motion } from "framer-motion";
import { RotateCcw, Sparkles, Star, Trophy, ArrowLeft } from "lucide-react";
import { playVictory } from "@/lib/games/sound";

interface GameCelebrationProps {
    score: number;
    total: number;
    stars: number;
    liveMode?: boolean;
    onPlayAgain: () => void;
    onBack: () => void;
}

const CONFETTI_COLORS = ["#f43f5e", "#f59e0b", "#10b981", "#0ea5e9", "#8b5cf6", "#ec4899"];

export function GameCelebration({
    score,
    total,
    stars,
    liveMode = false,
    onPlayAgain,
    onBack,
}: GameCelebrationProps) {
    useEffect(() => {
        playVictory();
    }, []);

    const message =
        stars === 3
            ? "Superstar! Amazing job!"
            : stars === 2
              ? "Great work! Keep shining!"
              : "Nice try! You finished it!";

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-sm p-4"
        >
            {/* Confetti particles */}
            <div className="pointer-events-none fixed inset-0 overflow-hidden">
                {Array.from({ length: 28 }).map((_, i) => (
                    <motion.div
                        key={i}
                        initial={{
                            x: `${(i * 37) % 100}vw`,
                            y: -20,
                            rotate: 0,
                            opacity: 1,
                        }}
                        animate={{
                            y: "105vh",
                            rotate: i % 2 === 0 ? 540 : -540,
                            opacity: [1, 1, 0],
                        }}
                        transition={{
                            duration: 2.4 + (i % 5) * 0.35,
                            delay: (i % 7) * 0.1,
                            repeat: Infinity,
                            ease: "easeIn",
                        }}
                        style={{
                            backgroundColor: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
                            width: i % 3 === 0 ? 12 : 8,
                            height: i % 3 === 0 ? 12 : 16,
                            borderRadius: i % 2 === 0 ? "9999px" : "3px",
                        }}
                        className="absolute"
                    />
                ))}
            </div>

            <motion.div
                initial={{ scale: 0.78, y: 24 }}
                animate={{ scale: 1, y: 0 }}
                transition={{ type: "spring", stiffness: 280, damping: 20 }}
                className="relative w-full max-w-md rounded-[2rem] bg-white p-8 text-center shadow-2xl border-4 border-amber-200"
            >
                <div className="mx-auto -mt-16 mb-4 flex h-24 w-24 items-center justify-center rounded-3xl bg-gradient-to-br from-amber-300 via-yellow-400 to-orange-400 shadow-xl ring-4 ring-white">
                    <Trophy className="h-12 w-12 text-white drop-shadow" />
                </div>

                <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-amber-700 border border-amber-200 mb-2">
                    <Sparkles className="h-3.5 w-3.5" />
                    {liveMode ? "Class Round Complete" : "Game Complete"}
                </div>

                <h2 className="text-3xl font-extrabold text-slate-900 font-[var(--font-games-display)]">
                    {message}
                </h2>

                {/* Animated Stars */}
                <div className="my-5 flex items-center justify-center gap-3">
                    {[1, 2, 3].map((idx) => {
                        const earned = idx <= stars;
                        return (
                            <motion.div
                                key={idx}
                                initial={{ scale: 0, rotate: -30 }}
                                animate={{ scale: 1, rotate: 0 }}
                                transition={{ delay: 0.2 + idx * 0.15, type: "spring", stiffness: 320 }}
                            >
                                <Star
                                    className={`h-12 w-12 ${
                                        earned
                                            ? "fill-amber-400 text-amber-500 drop-shadow-md"
                                            : "fill-slate-100 text-slate-300"
                                    }`}
                                />
                            </motion.div>
                        );
                    })}
                </div>

                <div className="mb-6 rounded-2xl bg-slate-50 p-4 border border-slate-100">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                        Score
                    </p>
                    <p className="text-3xl font-black text-indigo-600">
                        {score} <span className="text-lg font-bold text-slate-400">/ {total}</span>
                    </p>
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                    <button
                        onClick={onPlayAgain}
                        className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-500 to-violet-600 px-5 py-3.5 text-base font-bold text-white shadow-lg shadow-indigo-200 hover:brightness-110 active:scale-95 transition"
                    >
                        <RotateCcw className="h-5 w-5" />
                        Play Again
                    </button>
                    <button
                        onClick={onBack}
                        className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-slate-100 px-5 py-3.5 text-base font-bold text-slate-700 hover:bg-slate-200 active:scale-95 transition"
                    >
                        <ArrowLeft className="h-5 w-5" />
                        Back to Games
                    </button>
                </div>
            </motion.div>
        </motion.div>
    );
}
