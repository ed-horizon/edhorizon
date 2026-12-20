"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Sparkles } from "lucide-react";
import type { MonsterCategory, MonsterSortConfig, MonsterSortItem } from "@/lib/games/types";
import { playChomp, playCorrect, playWrong } from "@/lib/games/sound";

const MONSTER_STYLES: Record<
    MonsterCategory["color"],
    { bg: string; dark: string; cardBg: string; border: string; badge: string }
> = {
    mint: {
        bg: "#10b981",
        dark: "#047857",
        cardBg: "from-emerald-50 to-teal-100",
        border: "border-emerald-300",
        badge: "bg-emerald-600 text-white",
    },
    coral: {
        bg: "#f43f5e",
        dark: "#be123c",
        cardBg: "from-rose-50 to-pink-100",
        border: "border-rose-300",
        badge: "bg-rose-600 text-white",
    },
    sky: {
        bg: "#0ea5e9",
        dark: "#0369a1",
        cardBg: "from-sky-50 to-cyan-100",
        border: "border-sky-300",
        badge: "bg-sky-600 text-white",
    },
    amber: {
        bg: "#f59e0b",
        dark: "#b45309",
        cardBg: "from-amber-50 to-yellow-100",
        border: "border-amber-300",
        badge: "bg-amber-600 text-white",
    },
};

function shuffle<T>(arr: T[]): T[] {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

interface MonsterSortGameProps {
    config: MonsterSortConfig;
    liveMode: boolean;
    onComplete: (result: { score: number; total: number; stars: number }) => void;
}

export function MonsterSortGame({ config, liveMode, onComplete }: MonsterSortGameProps) {
    const categories = useMemo(() => config.categories ?? [], [config.categories]);
    const [queue, setQueue] = useState<MonsterSortItem[]>(() => shuffle(config.items ?? []));
    const [sortedCounts, setSortedCounts] = useState<Record<string, number>>({});
    const [chompingId, setChompingId] = useState<string | null>(null);
    const [shakingId, setShakingId] = useState<string | null>(null);
    const [mistakes, setMistakes] = useState(0);
    const [feedback, setFeedback] = useState<string | null>(null);

    const totalItems = config.items?.length ?? 0;

    const activeItem = queue[0];

    if (categories.length === 0 || totalItems === 0) {
        return <div className="p-8 text-center text-slate-500">Add categories and items to play!</div>;
    }

    const handleFeedMonster = (categoryId: string) => {
        if (!activeItem) return;
        if (activeItem.categoryId === categoryId) {
            playChomp();
            playCorrect();
            setChompingId(categoryId);
            setFeedback(`Yum! "${activeItem.label}" belongs here!`);
            setSortedCounts((prev) => ({
                ...prev,
                [categoryId]: (prev[categoryId] ?? 0) + 1,
            }));

            const remaining = queue.slice(1);
            setQueue(remaining);
            setTimeout(() => setChompingId(null), 500);

            if (remaining.length === 0) {
                setTimeout(() => {
                    const stars = mistakes <= 1 ? 3 : mistakes <= 3 ? 2 : 1;
                    onComplete({
                        score: Math.max(0, totalItems - Math.min(mistakes, totalItems)),
                        total: totalItems,
                        stars,
                    });
                }, 650);
            }
        } else {
            playWrong();
            setMistakes((m) => m + 1);
            setShakingId(categoryId);
            setFeedback("Hmm, not that monster! Try another one.");
            setTimeout(() => setShakingId(null), 500);
        }
    };

    const doneCount = totalItems - queue.length;

    return (
        <div className="relative w-full rounded-[2rem] bg-gradient-to-b from-amber-50 via-white to-emerald-50 p-5 md:p-8 shadow-xl border-4 border-white min-h-[540px] flex flex-col justify-between gap-6">
            {/* Progress Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                    <span className="rounded-full bg-emerald-100 px-4 py-1.5 text-sm font-black text-emerald-800">
                        Fed {doneCount} / {totalItems}
                    </span>
                    <span className="text-sm font-bold text-slate-500">
                        Tap or drag the card to the right hungry monster!
                    </span>
                </div>
                {feedback && (
                    <motion.div
                        key={feedback + doneCount + mistakes}
                        initial={{ scale: 0.9, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-extrabold ${
                            feedback.startsWith("Yum")
                                ? "bg-emerald-100 text-emerald-700"
                                : "bg-rose-100 text-rose-700"
                        }`}
                    >
                        <Sparkles className="h-4 w-4" />
                        {feedback}
                    </motion.div>
                )}
            </div>

            {/* Active Treat Card */}
            <div className="flex flex-col items-center justify-center py-2">
                <AnimatePresence mode="wait">
                    {activeItem ? (
                        <motion.div
                            key={activeItem.id}
                            draggable
                            onDragStart={(e) => {
                                const ev = e as unknown as React.DragEvent;
                                ev.dataTransfer?.setData("text/plain", activeItem.id);
                            }}
                            initial={{ scale: 0.7, y: -24, opacity: 0 }}
                            animate={{ scale: 1, y: 0, opacity: 1 }}
                            exit={{ scale: 0.5, y: 40, opacity: 0 }}
                            transition={{ type: "spring", stiffness: 320, damping: 22 }}
                            className="cursor-grab active:cursor-grabbing select-none rounded-3xl bg-white px-8 py-6 shadow-xl border-4 border-indigo-200 flex items-center gap-4 min-w-[240px] justify-center"
                        >
                            {activeItem.emoji && (
                                <span className="text-5xl leading-none">{activeItem.emoji}</span>
                            )}
                            <span className="text-3xl md:text-4xl font-black text-slate-900 font-[var(--font-games-display)]">
                                {activeItem.label}
                            </span>
                        </motion.div>
                    ) : (
                        <div className="text-2xl font-black text-emerald-600">
                            All monsters are full! 🎉
                        </div>
                    )}
                </AnimatePresence>
            </div>

            {/* Hungry Monsters Row */}
            <div
                className={`grid gap-4 ${
                    categories.length === 2
                        ? "grid-cols-1 sm:grid-cols-2"
                        : categories.length === 3
                          ? "grid-cols-1 sm:grid-cols-3"
                          : "grid-cols-2 md:grid-cols-4"
                }`}
            >
                {categories.map((cat, idx) => {
                    const style = MONSTER_STYLES[cat.color] ?? MONSTER_STYLES.mint;
                    const isChomping = chompingId === cat.id;
                    const isShaking = shakingId === cat.id;
                    const count = sortedCounts[cat.id] ?? 0;

                    return (
                        <motion.button
                            key={cat.id}
                            type="button"
                            onClick={() => handleFeedMonster(cat.id)}
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={(e) => {
                                e.preventDefault();
                                handleFeedMonster(cat.id);
                            }}
                            animate={
                                isChomping
                                    ? { scale: [1, 1.09, 0.96, 1] }
                                    : isShaking
                                      ? { x: [0, -10, 10, -8, 8, 0] }
                                      : { scale: 1 }
                            }
                            transition={{ duration: 0.42 }}
                            whileHover={{ y: -4, scale: 1.02 }}
                            whileTap={{ scale: 0.97 }}
                            className={`relative flex flex-col items-center rounded-3xl bg-gradient-to-b ${style.cardBg} p-5 border-4 ${style.border} shadow-md hover:shadow-xl transition cursor-pointer`}
                        >
                            {liveMode && (
                                <span className="absolute top-3 left-3 flex h-7 w-7 items-center justify-center rounded-full bg-slate-900 text-xs font-black text-white shadow">
                                    {idx + 1}
                                </span>
                            )}
                            <span className="absolute top-3 right-3 rounded-full bg-white/90 px-2.5 py-0.5 text-xs font-black text-slate-700 shadow-sm">
                                🍽️ {count}
                            </span>

                            {/* Custom SVG Friendly Monster */}
                            <svg viewBox="0 0 140 125" className="h-28 w-32 drop-shadow-md">
                                {/* Horns */}
                                <polygon points="34,30 22,8 48,22" fill={style.dark} />
                                <polygon points="106,30 118,8 92,22" fill={style.dark} />
                                {/* Body */}
                                <rect
                                    x="18"
                                    y="20"
                                    width="104"
                                    height="96"
                                    rx="42"
                                    fill={style.bg}
                                />
                                {/* Eyes */}
                                <circle cx="48" cy="52" r="14" fill="#ffffff" />
                                <circle cx="92" cy="52" r="14" fill="#ffffff" />
                                <circle cx="51" cy="52" r="6.5" fill="#0f172a" />
                                <circle cx="89" cy="52" r="6.5" fill="#0f172a" />
                                <circle cx="53" cy="49" r="2.2" fill="#ffffff" />
                                <circle cx="91" cy="49" r="2.2" fill="#ffffff" />
                                {/* Rosy Cheeks */}
                                <ellipse cx="32" cy="70" rx="7" ry="4" fill="#ffffff" opacity="0.35" />
                                <ellipse cx="108" cy="70" rx="7" ry="4" fill="#ffffff" opacity="0.35" />
                                {/* Mouth */}
                                <ellipse
                                    cx="70"
                                    cy="86"
                                    rx={isChomping ? 26 : 22}
                                    ry={isChomping ? 17 : 12}
                                    fill="#1e1b4b"
                                />
                                {/* Cute Teeth */}
                                <polygon points="56,76 62,76 59,83" fill="#ffffff" />
                                <polygon points="78,76 84,76 81,83" fill="#ffffff" />
                                {/* Tongue */}
                                <ellipse cx="70" cy="94" rx="11" ry="5" fill="#fb7185" />
                            </svg>

                            <span
                                className={`mt-2 rounded-2xl px-4 py-2 text-lg font-black shadow-sm ${style.badge} font-[var(--font-games-display)]`}
                            >
                                {cat.label}
                            </span>
                        </motion.button>
                    );
                })}
            </div>
        </div>
    );
}
