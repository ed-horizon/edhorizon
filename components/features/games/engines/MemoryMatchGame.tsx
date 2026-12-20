"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Sparkles } from "lucide-react";
import type { MemoryMatchConfig } from "@/lib/games/types";
import { playCorrect, playFlip, playWrong } from "@/lib/games/sound";

interface CardItem {
    uid: string;
    pairId: string;
    label: string;
    emoji?: string;
}

function shuffle<T>(arr: T[]): T[] {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

interface MemoryMatchGameProps {
    config: MemoryMatchConfig;
    liveMode: boolean;
    onComplete: (result: { score: number; total: number; stars: number }) => void;
}

export function MemoryMatchGame({ config, liveMode, onComplete }: MemoryMatchGameProps) {
    const pairs = useMemo(() => config.pairs ?? [], [config.pairs]);
    const [cards] = useState<CardItem[]>(() => {
        const deck: CardItem[] = [];
        for (const p of config.pairs ?? []) {
            deck.push({ uid: `${p.id}-L`, pairId: p.id, label: p.left, emoji: p.leftEmoji });
            deck.push({ uid: `${p.id}-R`, pairId: p.id, label: p.right, emoji: p.rightEmoji });
        }
        return shuffle(deck);
    });
    const [flippedIds, setFlippedIds] = useState<string[]>([]);
    const [matchedPairIds, setMatchedPairIds] = useState<Set<string>>(new Set());
    const [moves, setMoves] = useState(0);
    const [locked, setLocked] = useState(false);

    if (pairs.length === 0) {
        return <div className="p-8 text-center text-slate-500">Add at least two pairs to play!</div>;
    }

    const handleFlip = (card: CardItem) => {
        if (locked) return;
        if (flippedIds.includes(card.uid) || matchedPairIds.has(card.pairId)) return;

        playFlip();
        const nextFlipped = [...flippedIds, card.uid];
        setFlippedIds(nextFlipped);

        if (nextFlipped.length === 2) {
            setLocked(true);
            const nextMoves = moves + 1;
            setMoves(nextMoves);

            const [firstId, secondId] = nextFlipped;
            const firstCard = cards.find((c) => c.uid === firstId);
            const secondCard = cards.find((c) => c.uid === secondId);

            if (firstCard && secondCard && firstCard.pairId === secondCard.pairId) {
                setTimeout(() => {
                    playCorrect();
                    const nextMatched = new Set(matchedPairIds);
                    nextMatched.add(firstCard.pairId);
                    setMatchedPairIds(nextMatched);
                    setFlippedIds([]);
                    setLocked(false);

                    if (nextMatched.size === pairs.length) {
                        const stars =
                            nextMoves <= pairs.length + 2
                                ? 3
                                : nextMoves <= pairs.length * 2
                                  ? 2
                                  : 1;
                        setTimeout(() => {
                            onComplete({
                                score: pairs.length,
                                total: pairs.length,
                                stars,
                            });
                        }, 550);
                    }
                }, 420);
            } else {
                setTimeout(() => {
                    playWrong();
                    setFlippedIds([]);
                    setLocked(false);
                }, 850);
            }
        }
    };

    const gridCols =
        cards.length <= 8
            ? "grid-cols-2 sm:grid-cols-4"
            : cards.length <= 12
              ? "grid-cols-3 sm:grid-cols-4"
              : "grid-cols-4";

    return (
        <div className="relative w-full rounded-[2rem] bg-gradient-to-b from-violet-100 via-fuchsia-50 to-indigo-100 p-5 md:p-8 shadow-xl border-4 border-white min-h-[540px] flex flex-col gap-6">
            {/* HUD */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                    <span className="rounded-full bg-violet-600 px-4 py-1.5 text-sm font-black text-white shadow-sm">
                        Pairs: {matchedPairIds.size} / {pairs.length}
                    </span>
                    <span className="rounded-full bg-white px-4 py-1.5 text-sm font-extrabold text-violet-800 border border-violet-200">
                        Moves: {moves}
                    </span>
                </div>
                <div className="inline-flex items-center gap-1.5 text-sm font-bold text-violet-700">
                    <Sparkles className="h-4 w-4" />
                    {liveMode
                        ? "Ask students to call out two card numbers!"
                        : "Flip two cards to find matching pairs!"}
                </div>
            </div>

            {/* Card Grid */}
            <div className={`grid ${gridCols} gap-3.5 sm:gap-4 flex-1 place-items-stretch`}>
                {cards.map((card, index) => {
                    const isMatched = matchedPairIds.has(card.pairId);
                    const isRevealed = isMatched || flippedIds.includes(card.uid);

                    return (
                        <button
                            key={card.uid}
                            type="button"
                            onClick={() => handleFlip(card)}
                            className="group relative h-32 sm:h-36 [perspective:900px] focus:outline-none cursor-pointer"
                        >
                            <motion.div
                                animate={{ rotateY: isRevealed ? 180 : 0 }}
                                transition={{ type: "spring", stiffness: 280, damping: 22 }}
                                style={{ transformStyle: "preserve-3d" }}
                                className="relative h-full w-full"
                            >
                                {/* Card Back */}
                                <div
                                    style={{ backfaceVisibility: "hidden" }}
                                    className="absolute inset-0 flex flex-col items-center justify-center rounded-3xl bg-gradient-to-br from-violet-500 via-purple-500 to-indigo-600 border-4 border-white shadow-lg group-hover:scale-[1.03] transition"
                                >
                                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20 text-2xl font-black text-white backdrop-blur-sm font-[var(--font-games-display)]">
                                        {index + 1}
                                    </span>
                                    <span className="mt-1 text-[11px] font-bold uppercase tracking-widest text-violet-100">
                                        Flip
                                    </span>
                                </div>

                                {/* Card Front */}
                                <div
                                    style={{
                                        backfaceVisibility: "hidden",
                                        transform: "rotateY(180deg)",
                                    }}
                                    className={`absolute inset-0 flex flex-col items-center justify-center rounded-3xl border-4 p-3 text-center shadow-lg ${
                                        isMatched
                                            ? "bg-gradient-to-b from-amber-50 to-emerald-50 border-emerald-400 ring-4 ring-emerald-200/60"
                                            : "bg-white border-violet-200"
                                    }`}
                                >
                                    {card.emoji && (
                                        <span className="text-3xl sm:text-4xl leading-none mb-1.5">
                                            {card.emoji}
                                        </span>
                                    )}
                                    <span className="text-lg sm:text-xl font-black text-slate-900 leading-tight font-[var(--font-games-display)]">
                                        {card.label}
                                    </span>
                                    {isMatched && (
                                        <span className="absolute top-2 right-2 text-sm">⭐</span>
                                    )}
                                </div>
                            </motion.div>
                        </button>
                    );
                })}
            </div>
        </div>
    );
}
