"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Check, Sparkles } from "lucide-react";
import type { MatchFollowingConfig, MatchFollowingPair } from "@/lib/games/types";
import { playCorrect, playFlip, playWrong } from "@/lib/games/sound";

const RIBBON_COLORS = [
    "#f27449",
    "#0ea5e9",
    "#10b981",
    "#8b5cf6",
    "#f59e0b",
    "#ec4899",
    "#14b8a6",
    "#6366f1",
];

function shuffle<T>(arr: T[]): T[] {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

interface LineCoords {
    pairId: string;
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    color: string;
}

interface MatchFollowingGameProps {
    config: MatchFollowingConfig;
    liveMode: boolean;
    onComplete: (result: { score: number; total: number; stars: number }) => void;
}

export function MatchFollowingGame({
    config,
    liveMode,
    onComplete,
}: MatchFollowingGameProps) {
    const pairs = useMemo(() => config.pairs ?? [], [config.pairs]);
    const [rightOrder] = useState<MatchFollowingPair[]>(() => shuffle(config.pairs ?? []));

    const [selectedLeft, setSelectedLeft] = useState<string | null>(null);
    const [selectedRight, setSelectedRight] = useState<string | null>(null);
    const [matchedIds, setMatchedIds] = useState<string[]>([]);
    const [wrongPair, setWrongPair] = useState<{ left: string; right: string } | null>(null);
    const [mistakes, setMistakes] = useState(0);
    const [feedback, setFeedback] = useState<string | null>(null);
    const [lines, setLines] = useState<LineCoords[]>([]);

    const boardRef = useRef<HTMLDivElement | null>(null);
    const leftDotRefs = useRef<Record<string, HTMLSpanElement | null>>({});
    const rightDotRefs = useRef<Record<string, HTMLSpanElement | null>>({});

    // Recompute glowing SVG ribbon coordinates whenever matches change or window resizes
    useEffect(() => {
        const compute = () => {
            const board = boardRef.current;
            if (!board) return;
            const boardRect = board.getBoundingClientRect();
            const nextLines: LineCoords[] = [];

            matchedIds.forEach((pairId, idx) => {
                const lDot = leftDotRefs.current[pairId];
                const rDot = rightDotRefs.current[pairId];
                if (!lDot || !rDot) return;
                const lr = lDot.getBoundingClientRect();
                const rr = rDot.getBoundingClientRect();
                nextLines.push({
                    pairId,
                    x1: lr.left + lr.width / 2 - boardRect.left,
                    y1: lr.top + lr.height / 2 - boardRect.top,
                    x2: rr.left + rr.width / 2 - boardRect.left,
                    y2: rr.top + rr.height / 2 - boardRect.top,
                    color: RIBBON_COLORS[idx % RIBBON_COLORS.length],
                });
            });
            setLines(nextLines);
        };

        compute();
        const ro = new ResizeObserver(compute);
        if (boardRef.current) ro.observe(boardRef.current);
        window.addEventListener("resize", compute);
        return () => {
            ro.disconnect();
            window.removeEventListener("resize", compute);
        };
    }, [matchedIds]);

    if (pairs.length === 0) {
        return (
            <div className="p-8 text-center text-zinc-500">
                Add at least two matching pairs to play!
            </div>
        );
    }

    const evaluatePair = (leftId: string, rightId: string) => {
        if (leftId === rightId) {
            playCorrect();
            const nextMatched = [...matchedIds, leftId];
            setMatchedIds(nextMatched);
            setSelectedLeft(null);
            setSelectedRight(null);
            setFeedback("Great match! ✨");

            if (nextMatched.length === pairs.length) {
                setTimeout(() => {
                    const stars = mistakes === 0 ? 3 : mistakes <= 2 ? 2 : 1;
                    onComplete({
                        score: Math.max(0, pairs.length - Math.min(mistakes, pairs.length)),
                        total: pairs.length,
                        stars,
                    });
                }, 700);
            }
        } else {
            playWrong();
            setMistakes((m) => m + 1);
            setWrongPair({ left: leftId, right: rightId });
            setFeedback("Not a match — try another pair!");
            setTimeout(() => {
                setWrongPair(null);
                setSelectedLeft(null);
                setSelectedRight(null);
            }, 520);
        }
    };

    const handleLeftClick = (id: string) => {
        if (matchedIds.includes(id) || wrongPair) return;
        playFlip();
        if (selectedRight) {
            evaluatePair(id, selectedRight);
        } else {
            setSelectedLeft(selectedLeft === id ? null : id);
        }
    };

    const handleRightClick = (id: string) => {
        if (matchedIds.includes(id) || wrongPair) return;
        playFlip();
        if (selectedLeft) {
            evaluatePair(selectedLeft, id);
        } else {
            setSelectedRight(selectedRight === id ? null : id);
        }
    };

    const colorForMatched = (id: string) => {
        const idx = matchedIds.indexOf(id);
        return idx >= 0 ? RIBBON_COLORS[idx % RIBBON_COLORS.length] : null;
    };

    return (
        <div className="relative w-full overflow-hidden rounded-[2.25rem] games-glass-strong p-5 sm:p-8 min-h-[540px] flex flex-col gap-6">
            {/* Header Prompt */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                    <span className="rounded-full bg-zinc-900 px-4 py-1.5 text-xs font-bold text-white">
                        Matched {matchedIds.length} / {pairs.length}
                    </span>
                    <h2 className="text-base sm:text-lg font-bold text-zinc-900">
                        {config.prompt || "Connect each item on the left to its match on the right!"}
                    </h2>
                </div>

                {feedback && (
                    <motion.span
                        key={feedback + matchedIds.length + mistakes}
                        initial={{ scale: 0.9, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-bold ${
                            feedback.startsWith("Great")
                                ? "bg-emerald-500 text-white"
                                : "bg-rose-100 text-rose-700"
                        }`}
                    >
                        <Sparkles className="h-3.5 w-3.5" />
                        {feedback}
                    </motion.span>
                )}
            </div>

            {/* Two-Column Interactive Matching Board + Glowing SVG Ribbons */}
            <div
                ref={boardRef}
                className="relative flex-1 grid grid-cols-2 gap-10 sm:gap-24 items-center py-2"
            >
                {/* SVG Ribbon Layer */}
                <svg className="pointer-events-none absolute inset-0 h-full w-full z-10 overflow-visible">
                    {lines.map((line) => {
                        const midX = (line.x1 + line.x2) / 2;
                        const d = `M ${line.x1} ${line.y1} C ${midX} ${line.y1}, ${midX} ${line.y2}, ${line.x2} ${line.y2}`;
                        return (
                            <g key={line.pairId}>
                                <motion.path
                                    d={d}
                                    fill="none"
                                    stroke={line.color}
                                    strokeWidth="8"
                                    strokeLinecap="round"
                                    opacity={0.22}
                                    initial={{ pathLength: 0 }}
                                    animate={{ pathLength: 1 }}
                                    transition={{ duration: 0.35, ease: "easeOut" }}
                                />
                                <motion.path
                                    d={d}
                                    fill="none"
                                    stroke={line.color}
                                    strokeWidth="3.5"
                                    strokeLinecap="round"
                                    initial={{ pathLength: 0 }}
                                    animate={{ pathLength: 1 }}
                                    transition={{ duration: 0.35, ease: "easeOut" }}
                                />
                            </g>
                        );
                    })}
                </svg>

                {/* Left Column */}
                <div className="relative z-20 space-y-3.5">
                    {pairs.map((pair, idx) => {
                        const matchColor = colorForMatched(pair.id);
                        const isSelected = selectedLeft === pair.id;
                        const isWrong = wrongPair?.left === pair.id;

                        return (
                            <motion.button
                                key={pair.id}
                                type="button"
                                onClick={() => handleLeftClick(pair.id)}
                                animate={isWrong ? { x: [0, -8, 8, -6, 6, 0] } : { x: 0 }}
                                transition={{ duration: 0.38 }}
                                whileHover={!matchColor ? { scale: 1.02 } : undefined}
                                whileTap={!matchColor ? { scale: 0.97 } : undefined}
                                style={
                                    matchColor
                                        ? { borderColor: matchColor }
                                        : undefined
                                }
                                className={`relative w-full flex items-center justify-between gap-3 rounded-2xl border-2 px-4 py-3.5 text-left shadow-sm transition cursor-pointer ${
                                    matchColor
                                        ? "bg-white/95"
                                        : isSelected
                                          ? "bg-white border-[#f27449] ring-4 ring-[#f27449]/20 shadow-md"
                                          : isWrong
                                            ? "bg-rose-50 border-rose-400"
                                            : "bg-white/85 border-white hover:bg-white hover:shadow-md"
                                }`}
                            >
                                <div className="flex items-center gap-3 min-w-0">
                                    {liveMode && (
                                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-xs font-black text-white">
                                            {idx + 1}
                                        </span>
                                    )}
                                    {pair.leftEmoji && (
                                        <span className="text-2xl leading-none shrink-0">
                                            {pair.leftEmoji}
                                        </span>
                                    )}
                                    <span className="text-base sm:text-lg font-bold text-zinc-900 truncate">
                                        {pair.left}
                                    </span>
                                </div>

                                <span
                                    ref={(el) => {
                                        leftDotRefs.current[pair.id] = el;
                                    }}
                                    style={matchColor ? { backgroundColor: matchColor } : undefined}
                                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 border-white shadow-sm transition ${
                                        matchColor
                                            ? "text-white"
                                            : isSelected
                                              ? "bg-[#f27449]"
                                              : "bg-zinc-200"
                                    }`}
                                >
                                    {matchColor && <Check className="h-3 w-3" />}
                                </span>
                            </motion.button>
                        );
                    })}
                </div>

                {/* Right Column (Shuffled) */}
                <div className="relative z-20 space-y-3.5">
                    {rightOrder.map((pair, idx) => {
                        const matchColor = colorForMatched(pair.id);
                        const isSelected = selectedRight === pair.id;
                        const isWrong = wrongPair?.right === pair.id;
                        const letterBadge = String.fromCharCode(65 + idx);

                        return (
                            <motion.button
                                key={pair.id}
                                type="button"
                                onClick={() => handleRightClick(pair.id)}
                                animate={isWrong ? { x: [0, -8, 8, -6, 6, 0] } : { x: 0 }}
                                transition={{ duration: 0.38 }}
                                whileHover={!matchColor ? { scale: 1.02 } : undefined}
                                whileTap={!matchColor ? { scale: 0.97 } : undefined}
                                style={
                                    matchColor
                                        ? { borderColor: matchColor }
                                        : undefined
                                }
                                className={`relative w-full flex items-center justify-between gap-3 rounded-2xl border-2 px-4 py-3.5 text-left shadow-sm transition cursor-pointer ${
                                    matchColor
                                        ? "bg-white/95"
                                        : isSelected
                                          ? "bg-white border-[#f27449] ring-4 ring-[#f27449]/20 shadow-md"
                                          : isWrong
                                            ? "bg-rose-50 border-rose-400"
                                            : "bg-white/85 border-white hover:bg-white hover:shadow-md"
                                }`}
                            >
                                <span
                                    ref={(el) => {
                                        rightDotRefs.current[pair.id] = el;
                                    }}
                                    style={matchColor ? { backgroundColor: matchColor } : undefined}
                                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 border-white shadow-sm transition ${
                                        matchColor
                                            ? "text-white"
                                            : isSelected
                                              ? "bg-[#f27449]"
                                              : "bg-zinc-200"
                                    }`}
                                >
                                    {matchColor && <Check className="h-3 w-3" />}
                                </span>

                                <div className="flex items-center gap-3 min-w-0 flex-1 justify-end text-right">
                                    <span className="text-base sm:text-lg font-bold text-zinc-900 truncate">
                                        {pair.right}
                                    </span>
                                    {pair.rightEmoji && (
                                        <span className="text-2xl leading-none shrink-0">
                                            {pair.rightEmoji}
                                        </span>
                                    )}
                                    {liveMode && (
                                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#f27449] text-xs font-black text-white">
                                            {letterBadge}
                                        </span>
                                    )}
                                </div>
                            </motion.button>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}
