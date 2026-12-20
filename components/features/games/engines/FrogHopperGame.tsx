"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Sparkles } from "lucide-react";
import type { FrogHopperConfig } from "@/lib/games/types";
import { playCorrect, playHop, playWrong } from "@/lib/games/sound";

interface FrogHopperGameProps {
    config: FrogHopperConfig;
    liveMode: boolean;
    onComplete: (result: { score: number; total: number; stars: number }) => void;
}

export function FrogHopperGame({ config, liveMode, onComplete }: FrogHopperGameProps) {
    const questions = useMemo(() => config.questions ?? [], [config.questions]);
    const [step, setStep] = useState(0);
    const [jumping, setJumping] = useState(false);
    const [wrongIdx, setWrongIdx] = useState<number | null>(null);
    const [mistakes, setMistakes] = useState(0);
    const [feedback, setFeedback] = useState<string | null>(null);

    const currentQ = questions[step];

    if (!currentQ) {
        return <div className="p-8 text-center text-slate-500">Add at least one question to play!</div>;
    }

    const handleChoice = (idx: number) => {
        if (jumping) return;

        if (idx === currentQ.correctIndex) {
            playHop();
            playCorrect();
            setJumping(true);
            setFeedback("Ribbit! Great jump!");

            setTimeout(() => {
                setJumping(false);
                if (step + 1 < questions.length) {
                    setStep((s) => s + 1);
                    setWrongIdx(null);
                    setFeedback(null);
                } else {
                    const stars = mistakes === 0 ? 3 : mistakes <= 2 ? 2 : 1;
                    onComplete({
                        score: Math.max(0, questions.length - Math.min(mistakes, questions.length)),
                        total: questions.length,
                        stars,
                    });
                }
            }, 650);
        } else {
            playWrong();
            setMistakes((m) => m + 1);
            setWrongIdx(idx);
            setFeedback("Splash! Try another lily pad!");
            setTimeout(() => setWrongIdx(null), 500);
        }
    };

    const padCount = questions.length + 1; // +1 for treasure pad

    return (
        <div className="relative w-full overflow-hidden rounded-[2rem] bg-gradient-to-b from-teal-300 via-cyan-400 to-emerald-500 p-5 md:p-8 shadow-xl border-4 border-white min-h-[540px] flex flex-col justify-between gap-6">
            {/* Pond Water Ripples */}
            <div className="pointer-events-none absolute inset-0 opacity-20">
                <div className="absolute top-12 left-16 h-24 w-48 rounded-full border-4 border-white" />
                <div className="absolute bottom-20 right-14 h-28 w-56 rounded-full border-4 border-white" />
            </div>

            {/* Lily Pad Path Visualization */}
            <div className="relative z-10 rounded-3xl bg-teal-900/20 backdrop-blur-sm p-4 border border-white/30 overflow-x-auto">
                <div className="flex items-center justify-between gap-2 min-w-[460px] px-3 py-3">
                    {Array.from({ length: padCount }).map((_, idx) => {
                        const isTreasure = idx === padCount - 1;
                        const isHere = idx === step;
                        const isPassed = idx < step;

                        return (
                            <div key={idx} className="relative flex flex-col items-center flex-1">
                                {/* Animated Frog */}
                                {isHere && (
                                    <motion.div
                                        layoutId="freddie-frog"
                                        animate={
                                            jumping
                                                ? { y: [0, -34, 0], scale: [1, 1.15, 1] }
                                                : { y: [0, -4, 0] }
                                        }
                                        transition={
                                            jumping
                                                ? { duration: 0.5 }
                                                : { duration: 1.8, repeat: Infinity }
                                        }
                                        className="absolute -top-9 z-20 text-4xl drop-shadow-md select-none"
                                    >
                                        🐸
                                    </motion.div>
                                )}

                                {/* Lily Pad or Treasure */}
                                <div
                                    className={`flex h-12 w-14 items-center justify-center rounded-full border-2 font-black text-sm shadow-md transition ${
                                        isTreasure
                                            ? "bg-amber-300 border-amber-100 text-2xl"
                                            : isPassed
                                              ? "bg-lime-300 border-lime-100 text-emerald-900"
                                              : isHere
                                                ? "bg-emerald-300 border-white ring-4 ring-white/50 text-emerald-950"
                                                : "bg-emerald-600/80 border-emerald-300/60 text-white"
                                    }`}
                                >
                                    {isTreasure ? "🏆" : isPassed ? "✓" : idx + 1}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* Question Card */}
            <div className="relative z-10 mx-auto w-full max-w-2xl rounded-3xl bg-white/95 p-6 shadow-xl border-4 border-emerald-100 text-center">
                <div className="flex items-center justify-center gap-3 mb-2">
                    <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-emerald-800">
                        Lily Pad {step + 1} of {questions.length}
                    </span>
                </div>

                <div className="flex items-center justify-center gap-3">
                    {currentQ.emoji && <span className="text-4xl">{currentQ.emoji}</span>}
                    <h2 className="text-2xl md:text-3xl font-black text-slate-900 font-[var(--font-games-display)]">
                        {currentQ.prompt}
                    </h2>
                </div>

                {feedback && (
                    <motion.div
                        key={feedback + step + mistakes}
                        initial={{ scale: 0.9, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        className={`mt-3 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-sm font-extrabold ${
                            feedback.startsWith("Ribbit")
                                ? "bg-emerald-100 text-emerald-700"
                                : "bg-amber-100 text-amber-800"
                        }`}
                    >
                        <Sparkles className="h-4 w-4" />
                        {feedback}
                    </motion.div>
                )}
            </div>

            {/* Answer Stones */}
            <div className="relative z-10 mx-auto w-full max-w-2xl grid grid-cols-1 sm:grid-cols-2 gap-4">
                {currentQ.options.map((opt, idx) => {
                    const isWrong = wrongIdx === idx;
                    const badge = liveMode ? `${idx + 1}` : String.fromCharCode(65 + idx);
                    return (
                        <motion.button
                            key={`${step}-${idx}`}
                            type="button"
                            onClick={() => handleChoice(idx)}
                            animate={isWrong ? { x: [0, -10, 10, -8, 8, 0] } : { x: 0 }}
                            transition={{ duration: 0.4 }}
                            whileHover={{ y: -3, scale: 1.02 }}
                            whileTap={{ scale: 0.96 }}
                            className={`flex items-center gap-4 rounded-3xl border-b-4 px-5 py-4 text-left shadow-lg transition cursor-pointer ${
                                isWrong
                                    ? "bg-rose-100 border-rose-400 text-rose-900"
                                    : "bg-white border-emerald-300 text-slate-900 hover:bg-lime-50"
                            }`}
                        >
                            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-lg font-black text-white shadow">
                                {badge}
                            </span>
                            <span className="text-xl font-black font-[var(--font-games-display)]">
                                {opt}
                            </span>
                        </motion.button>
                    );
                })}
            </div>
        </div>
    );
}
