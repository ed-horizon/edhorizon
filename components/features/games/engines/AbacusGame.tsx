"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Check, Delete, Eraser, Eye, Lightbulb, Play, Zap } from "lucide-react";
import type { AbacusConfig, AbacusLevel, AbacusMode } from "@/lib/games/types";
import {
    formatTerm,
    fromRods,
    generateQuestions,
    hintFor,
    normalizeAbacusConfig,
    rodCountFor,
    toRods,
    type AbacusQuestion,
} from "@/lib/games/abacus";
import { playCorrect, playFlip, playPop, playWrong } from "@/lib/games/sound";

const MODE_INFO: Record<AbacusMode, { name: string; blurb: string; instruction: string }> = {
    read: {
        name: "Read",
        blurb: "Look at the beads and say the number",
        instruction: "What number do the beads show?",
    },
    build: {
        name: "Build",
        blurb: "Slide the beads to make a number",
        instruction: "Make this number on the abacus",
    },
    calculate: {
        name: "Calculate",
        blurb: "Solve the sum on the beads",
        instruction: "Solve the sum on the abacus",
    },
    flash: {
        name: "Flash",
        blurb: "Watch the numbers and solve in your head",
        instruction: "Picture the beads in your mind",
    },
};

const LEVEL_NAMES: Record<AbacusLevel, string> = {
    direct: "Direct beads",
    five: "5-friends",
    ten: "10-friends",
    mixed: "Mixed friends",
};

// One colour per place value, ones first.
const ROD_COLORS = [
    { light: "#ff9a76", dark: "#dd4f26" },
    { light: "#63b8f2", dark: "#1f74bd" },
    { light: "#6fd3a4", dark: "#1f8f60" },
    { light: "#b9a0f0", dark: "#7250c4" },
];
const PLACE_LABELS = ["Ones", "Tens", "Hundreds", "Thousands"];

const BEAD_H = 34;
const HEAVEN_H = BEAD_H * 2;
const BEAM_H = 12;
const EARTH_H = BEAD_H * 5;

const PRIMARY_BUTTON =
    "inline-flex items-center justify-center gap-2 rounded-full bg-zinc-900 px-6 py-3 text-base font-bold text-white shadow-lg hover:bg-zinc-800 active:scale-95 transition cursor-pointer disabled:opacity-40 disabled:cursor-default";
const SOFT_BUTTON =
    "inline-flex items-center justify-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-bold text-zinc-800 shadow-sm hover:bg-orange-50 active:scale-95 transition cursor-pointer";

/* ---------- The soroban ---------- */

function Bead({
    top,
    place,
    engaged,
    label,
    onSet,
}: {
    top: number;
    place: number;
    engaged: boolean;
    label: string;
    /** undefined = display only. "up"/"down" = slid, "tap" = tapped. */
    onSet?: (gesture: "up" | "down" | "tap") => void;
}) {
    const startY = useRef<number | null>(null);
    const color = ROD_COLORS[place];

    const handleUp = (e: PointerEvent) => {
        if (startY.current === null) return;
        const dy = e.clientY - startY.current;
        startY.current = null;
        onSet?.(Math.abs(dy) < 10 ? "tap" : dy < 0 ? "up" : "down");
    };

    return (
        <button
            type="button"
            disabled={!onSet}
            aria-label={label}
            aria-pressed={engaged}
            onPointerDown={(e) => {
                startY.current = e.clientY;
                e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerUp={handleUp}
            onPointerCancel={() => {
                startY.current = null;
            }}
            // Pointer taps are handled above; this only covers keyboard presses.
            onClick={(e) => {
                if (e.detail === 0) onSet?.("tap");
            }}
            className="absolute inset-x-0 z-10 mx-auto block w-full max-w-[84px] touch-none select-none rounded-full transition-[top] duration-150 ease-out enabled:cursor-pointer focus-visible:outline-3 focus-visible:outline-zinc-900"
            style={{ top, height: BEAD_H }}
        >
            <svg viewBox="0 0 84 34" preserveAspectRatio="none" className="h-full w-full" aria-hidden>
                <path
                    d="M26 1.5 H58 Q62 1.5 65 4.5 L81 15 Q83 17 81 19 L65 29.5 Q62 32.5 58 32.5 H26 Q22 32.5 19 29.5 L3 19 Q1 17 3 15 L19 4.5 Q22 1.5 26 1.5 Z"
                    fill={color.dark}
                />
                <path
                    d="M27 3 H57 Q61 3 64 6 L78 16 H6 L20 6 Q23 3 27 3 Z"
                    fill={color.light}
                />
                <path d="M28 7 H52" stroke="#fff" strokeOpacity=".6" strokeWidth="3" strokeLinecap="round" />
            </svg>
        </button>
    );
}

function Soroban({
    rods,
    onChange,
    showValues = false,
}: {
    rods: number[];
    onChange?: (rods: number[]) => void;
    showValues?: boolean;
}) {
    const setDigit = (place: number, digit: number) => {
        if (!onChange || rods[place] === digit) return;
        playFlip();
        onChange(rods.map((d, p) => (p === place ? digit : d)));
    };

    return (
        <div className="mx-auto w-full max-w-md">
            <div className="rounded-3xl bg-[#6b3f26] p-3 shadow-xl">
                <div className="relative flex rounded-2xl bg-[#fff4df] px-2">
                    <div
                        className="absolute inset-x-0 z-0 bg-[#6b3f26]"
                        style={{ top: HEAVEN_H, height: BEAM_H }}
                    />
                    {rods
                        .map((digit, place) => ({ digit, place }))
                        .reverse()
                        .map(({ digit, place }) => {
                            const heaven = digit >= 5;
                            const earth = digit % 5;
                            const name = PLACE_LABELS[place];
                            return (
                                <div
                                    key={place}
                                    className="relative flex-1"
                                    style={{ height: HEAVEN_H + BEAM_H + EARTH_H }}
                                >
                                    <div className="absolute inset-y-0 left-1/2 w-1.5 -translate-x-1/2 bg-[#c69a6b]" />
                                    <div
                                        className="absolute left-1/2 z-10 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-[#fff4df]"
                                        style={{ top: HEAVEN_H + BEAM_H / 2 - 3 }}
                                    />
                                    <Bead
                                        top={heaven ? BEAD_H : 0}
                                        place={place}
                                        engaged={heaven}
                                        label={`${name} five bead`}
                                        onSet={
                                            onChange &&
                                            ((g) => {
                                                const on = g === "tap" ? !heaven : g === "down";
                                                setDigit(place, earth + (on ? 5 : 0));
                                            })
                                        }
                                    />
                                    {[0, 1, 2, 3].map((i) => {
                                        const on = i < earth;
                                        return (
                                            <Bead
                                                key={i}
                                                top={HEAVEN_H + BEAM_H + BEAD_H * (on ? i : i + 1)}
                                                place={place}
                                                engaged={on}
                                                label={`${name} one bead ${i + 1}`}
                                                onSet={
                                                    onChange &&
                                                    ((g) => {
                                                        const up = g === "tap" ? !on : g === "up";
                                                        if (up === on) return;
                                                        setDigit(place, (heaven ? 5 : 0) + (up ? i + 1 : i));
                                                    })
                                                }
                                            />
                                        );
                                    })}
                                </div>
                            );
                        })}
                </div>
            </div>
            <div className="mt-2 flex px-5">
                {rods
                    .map((digit, place) => ({ digit, place }))
                    .reverse()
                    .map(({ digit, place }) => (
                        <div key={place} className="flex-1 text-center">
                            {showValues && (
                                <div className="text-2xl font-bold tabular-nums text-zinc-900 font-[var(--font-games-display)]">
                                    {digit}
                                </div>
                            )}
                            <div className="text-xs font-bold text-zinc-900">{PLACE_LABELS[place]}</div>
                        </div>
                    ))}
            </div>
        </div>
    );
}

/* ---------- One question ---------- */

function NumberPad({ value, onChange }: { value: string; onChange: (next: string) => void }) {
    const press = (key: string) => {
        playPop();
        onChange(key === "back" ? value.slice(0, -1) : (value + key).slice(0, 5));
    };
    return (
        <div className="mx-auto grid w-full max-w-[260px] grid-cols-3 gap-2">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "back"].map((key) =>
                key === "" ? (
                    <span key="gap" />
                ) : (
                    <button
                        key={key}
                        type="button"
                        aria-label={key === "back" ? "Delete last digit" : key}
                        onClick={() => press(key)}
                        className="flex h-13 items-center justify-center rounded-2xl bg-white text-2xl font-bold text-zinc-900 shadow-sm hover:bg-orange-50 active:scale-95 transition cursor-pointer font-[var(--font-games-display)]"
                    >
                        {key === "back" ? <Delete className="h-6 w-6" /> : key}
                    </button>
                )
            )}
        </div>
    );
}

function QuestionView({
    question,
    config,
    liveMode,
    onNext,
}: {
    question: AbacusQuestion;
    config: AbacusConfig;
    liveMode: boolean;
    onNext: (firstTry: boolean) => void;
}) {
    const rodCount = rodCountFor(config);
    const { mode, answer } = question;
    const terms = "terms" in question ? question.terms : null;

    const [rods, setRods] = useState(() => toRods(mode === "read" ? answer : 0, rodCount));
    const [typed, setTyped] = useState("");
    const [wrongPicks, setWrongPicks] = useState<number[]>([]);
    const [mistakes, setMistakes] = useState(0);
    const [status, setStatus] = useState<"playing" | "correct" | "revealed">("playing");
    const [hint, setHint] = useState<string | null>(null);
    // Calculate: how many numbers of the sum are already on the beads.
    const [termsDone, setTermsDone] = useState(0);
    // Flash: -1 = waiting to start, 0..n-1 = showing that number, n = time to answer.
    const [flashIdx, setFlashIdx] = useState(-1);
    const [flashVisible, setFlashVisible] = useState(false);

    const playing = status === "playing";
    const termCount = terms?.length ?? 0;

    useEffect(() => {
        if (mode !== "flash" || flashIdx < 0 || flashIdx >= termCount) return;
        // A short blank between numbers, so 3 then 3 looks like two numbers.
        const hide = setTimeout(() => setFlashVisible(false), config.flashSpeedMs);
        const next = setTimeout(() => {
            setFlashIdx(flashIdx + 1);
            setFlashVisible(true);
        }, config.flashSpeedMs + 250);
        return () => {
            clearTimeout(hide);
            clearTimeout(next);
        };
    }, [mode, flashIdx, termCount, config.flashSpeedMs]);

    useEffect(() => {
        if (status !== "correct") return;
        const timer = setTimeout(() => onNext(mistakes === 0), 1100);
        return () => clearTimeout(timer);
        // Only the switch to "correct" should schedule the move to the next question.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [status]);

    const submit = (value: number) => {
        if (!playing) return;
        if (value === answer) {
            playCorrect();
            setHint(null);
            setStatus("correct");
        } else {
            playWrong();
            setMistakes((m) => m + 1);
            if (mode === "read") setWrongPicks((w) => [...w, value]);
            if (mode === "flash") setTyped("");
        }
    };

    const reveal = () => {
        setStatus("revealed");
        setHint(null);
        setRods(toRods(answer, rodCount));
        // Showing the answer never earns the point.
        setMistakes((m) => Math.max(1, m));
    };

    const moveBeads = (next: number[]) => {
        setRods(next);
        setHint(null);
        if (mode === "calculate" && terms) {
            const target = terms.slice(0, termsDone + 1).reduce((a, b) => a + b, 0);
            if (termsDone < terms.length && fromRods(next) === target) setTermsDone(termsDone + 1);
        }
    };

    const clearBeads = () => {
        setRods(toRods(0, rodCount));
        setTermsDone(0);
        setHint(null);
    };

    const showHint = () => {
        if (!terms) return;
        const total = terms.slice(0, termsDone).reduce((a, b) => a + b, 0);
        if (termsDone >= terms.length) setHint("All numbers are done. Press Check!");
        else if (fromRods(rods) !== total) setHint(`The beads should show ${total} before the next number.`);
        else setHint(hintFor(total, terms[termsDone]));
    };

    const answering = mode === "flash" && flashIdx >= termCount;

    // Let teachers and children on a laptop type the flash answer.
    useEffect(() => {
        if (!answering || !playing) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.metaKey || e.ctrlKey || e.altKey) return;
            if (/^\d$/.test(e.key)) setTyped((t) => (t + e.key).slice(0, 5));
            else if (e.key === "Backspace") setTyped((t) => t.slice(0, -1));
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [answering, playing]);

    const startFlash = () => {
        setTyped("");
        setFlashVisible(true);
        setFlashIdx(0);
    };

    const usesBeads = mode === "build" || mode === "calculate";

    return (
        <div className="space-y-5">
            <div className="text-center">
                <p className="text-base font-bold text-orange-950/75">{MODE_INFO[mode].instruction}</p>

                {mode === "build" && (
                    <p className="mt-1 text-6xl font-bold tabular-nums text-zinc-900 font-[var(--font-games-display)]">
                        {answer}
                    </p>
                )}

                {mode === "calculate" && terms && (
                    <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                        {terms.map((term, i) => (
                            <span
                                key={i}
                                className={`rounded-2xl px-4 py-2 text-3xl font-bold tabular-nums transition font-[var(--font-games-display)] ${
                                    i < termsDone
                                        ? "bg-emerald-100 text-emerald-700"
                                        : i === termsDone && playing
                                          ? "bg-white text-zinc-900 ring-3 ring-orange-500"
                                          : "bg-white/70 text-zinc-500"
                                }`}
                            >
                                {formatTerm(term, i === 0)}
                            </span>
                        ))}
                    </div>
                )}
            </div>

            {mode !== "flash" && (
                <Soroban
                    rods={rods}
                    onChange={usesBeads && playing ? moveBeads : undefined}
                    showValues={!playing || (usesBeads && config.showRodValues)}
                />
            )}

            {mode === "flash" && terms && (
                <>
                    {status === "revealed" ? (
                        <Soroban rods={rods} showValues />
                    ) : (
                        <div className="mx-auto flex h-44 w-full max-w-md items-center justify-center rounded-3xl bg-zinc-900 text-white">
                            {flashIdx < 0 ? (
                                <button type="button" onClick={startFlash} className={SOFT_BUTTON}>
                                    <Play className="h-4 w-4 fill-current" />
                                    Start flashing {terms.length} numbers
                                </button>
                            ) : answering ? (
                                <span className="text-7xl font-bold tabular-nums font-[var(--font-games-display)]">
                                    {typed || <span className="text-zinc-500">?</span>}
                                </span>
                            ) : (
                                <span
                                    aria-live="assertive"
                                    className="text-8xl font-bold tabular-nums font-[var(--font-games-display)]"
                                >
                                    {flashVisible ? formatTerm(terms[flashIdx], flashIdx === 0) : ""}
                                </span>
                            )}
                        </div>
                    )}
                    {answering && playing && <NumberPad value={typed} onChange={setTyped} />}
                    {status === "revealed" && (
                        <p className="text-center text-xl font-bold tabular-nums text-zinc-900">
                            {terms.map((t, i) => formatTerm(t, i === 0)).join(" ")} = {answer}
                        </p>
                    )}
                </>
            )}

            {question.mode === "read" && (
                <div className="mx-auto grid w-full max-w-md grid-cols-2 gap-3">
                    {question.options.map((option, i) => {
                        const wrong = wrongPicks.includes(option);
                        const right = !playing && option === answer;
                        return (
                            <button
                                key={option}
                                type="button"
                                disabled={!playing || wrong}
                                onClick={() => submit(option)}
                                className={`relative rounded-2xl py-4 text-3xl font-bold tabular-nums shadow-sm transition enabled:cursor-pointer enabled:hover:bg-orange-50 enabled:active:scale-95 font-[var(--font-games-display)] ${
                                    right
                                        ? "bg-emerald-500 text-white"
                                        : wrong
                                          ? "bg-white/50 text-zinc-400 line-through"
                                          : "bg-white text-zinc-900"
                                }`}
                            >
                                {liveMode && (
                                    <span className="absolute left-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-zinc-900 text-sm text-white">
                                        {String.fromCharCode(65 + i)}
                                    </span>
                                )}
                                {option}
                            </button>
                        );
                    })}
                </div>
            )}

            <div aria-live="polite" className="min-h-7 text-center text-base font-bold">
                {status === "correct" && (
                    <motion.p initial={{ scale: 0.8 }} animate={{ scale: 1 }} className="text-emerald-800">
                        Correct! It is {answer}.
                    </motion.p>
                )}
                {status === "revealed" && <p className="text-zinc-900">The answer is {answer}.</p>}
                {playing && hint && <p className="text-zinc-900">{hint}</p>}
                {playing && !hint && mistakes > 0 && (
                    <motion.p
                        key={mistakes}
                        animate={{ x: [0, -8, 8, -5, 5, 0] }}
                        transition={{ duration: 0.35 }}
                        className="text-red-800"
                    >
                        Not yet. Look again and have another go!
                    </motion.p>
                )}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
                {playing && usesBeads && (
                    <button type="button" onClick={clearBeads} className={SOFT_BUTTON}>
                        <Eraser className="h-4 w-4" />
                        Clear
                    </button>
                )}
                {playing && mode === "calculate" && (
                    <button type="button" onClick={showHint} className={SOFT_BUTTON}>
                        <Lightbulb className="h-4 w-4" />
                        Hint
                    </button>
                )}
                {playing && answering && (
                    <button type="button" onClick={startFlash} className={SOFT_BUTTON}>
                        <Zap className="h-4 w-4" />
                        Flash again
                    </button>
                )}
                {playing && mistakes >= 2 && (mode !== "flash" || answering) && (
                    <button type="button" onClick={reveal} className={SOFT_BUTTON}>
                        <Eye className="h-4 w-4" />
                        Show answer
                    </button>
                )}
                {playing && (usesBeads || answering) && (
                    <button
                        type="button"
                        disabled={answering && typed === ""}
                        onClick={() => submit(usesBeads ? fromRods(rods) : Number(typed))}
                        className={PRIMARY_BUTTON}
                    >
                        <Check className="h-5 w-5" />
                        Check
                    </button>
                )}
                {status === "revealed" && (
                    <button type="button" onClick={() => onNext(false)} className={PRIMARY_BUTTON}>
                        Next
                        <ArrowRight className="h-5 w-5" />
                    </button>
                )}
            </div>
        </div>
    );
}

/* ---------- Game shell ---------- */

interface AbacusGameProps {
    config: AbacusConfig;
    liveMode: boolean;
    onComplete: (result: { score: number; total: number; stars: number }) => void;
}

export function AbacusGame({ config: rawConfig, liveMode, onComplete }: AbacusGameProps) {
    const config = useMemo(() => normalizeAbacusConfig(rawConfig), [rawConfig]);
    const [questions, setQuestions] = useState<AbacusQuestion[] | null>(null);
    const [idx, setIdx] = useState(0);
    const [score, setScore] = useState(0);

    const start = (modes: AbacusMode[]) => {
        playPop();
        setQuestions(generateQuestions(config, modes));
    };

    const handleNext = (firstTry: boolean) => {
        if (!questions) return;
        const nextScore = score + (firstTry ? 1 : 0);
        setScore(nextScore);
        if (idx + 1 < questions.length) {
            setIdx(idx + 1);
            return;
        }
        const ratio = nextScore / questions.length;
        onComplete({
            score: nextScore,
            total: questions.length,
            stars: ratio >= 0.9 ? 3 : ratio >= 0.6 ? 2 : 1,
        });
    };

    const shell =
        "relative w-full min-h-[540px] overflow-hidden rounded-[2rem] border-4 border-white bg-gradient-to-b from-amber-200 to-orange-300 p-4 shadow-xl sm:p-8";

    if (!questions) {
        return (
            <div className={`${shell} flex flex-col items-center justify-center gap-6`}>
                <div className="text-center">
                    <h2 className="text-3xl font-bold text-zinc-900 sm:text-4xl font-[var(--font-games-display)]">
                        What shall we practise?
                    </h2>
                    <p className="mt-1 text-sm font-bold text-orange-950/75">
                        {LEVEL_NAMES[config.level]}, {config.digits}-digit numbers
                    </p>
                </div>
                <div className="grid w-full max-w-2xl grid-cols-1 gap-3 sm:grid-cols-2">
                    {config.modes.map((mode) => (
                        <button
                            key={mode}
                            type="button"
                            onClick={() => start([mode])}
                            className="rounded-3xl bg-white p-5 text-left shadow-sm hover:bg-orange-50 active:scale-[0.98] transition cursor-pointer"
                        >
                            <span className="block text-2xl font-bold text-zinc-900 font-[var(--font-games-display)]">
                                {MODE_INFO[mode].name}
                            </span>
                            <span className="block text-sm font-semibold text-zinc-600">
                                {MODE_INFO[mode].blurb}
                            </span>
                        </button>
                    ))}
                </div>
                {config.modes.length > 1 && (
                    <button type="button" onClick={() => start(config.modes)} className={PRIMARY_BUTTON}>
                        <Play className="h-4 w-4 fill-current" />
                        Play all
                    </button>
                )}
            </div>
        );
    }

    const question = questions[idx];

    return (
        <div className={shell}>
            <div className="mb-5 flex items-center gap-4">
                <span className="text-sm font-bold text-zinc-900">{MODE_INFO[question.mode].name}</span>
                <div className="h-3 flex-1 overflow-hidden rounded-full bg-white/60">
                    <div
                        className="h-full rounded-full bg-zinc-900 transition-[width] duration-300"
                        style={{ width: `${(idx / questions.length) * 100}%` }}
                    />
                </div>
                <span className="text-sm font-bold tabular-nums text-zinc-900">
                    {idx + 1} of {questions.length}
                </span>
            </div>
            <QuestionView
                key={idx}
                question={question}
                config={config}
                liveMode={liveMode}
                onNext={handleNext}
            />
        </div>
    );
}
