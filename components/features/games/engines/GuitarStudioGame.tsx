"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Ear, Music, Sparkles, Volume2 } from "lucide-react";
import type { GuitarStudioConfig } from "@/lib/games/types";
import {
    GUITAR_CHORDS,
    GUITAR_STRINGS,
    midiToNoteName,
    pluckGuitarNote,
    prewarmGuitarAudio,
    strumGuitarChord,
} from "@/lib/games/music-audio";
import { playCorrect, playWrong } from "@/lib/games/sound";

type GuitarMode = "teach" | "follow" | "ear";

const FINGER_COLORS: Record<number, string> = {
    1: "bg-sky-500 border-sky-200",
    2: "bg-emerald-500 border-emerald-200",
    3: "bg-[#f27449] border-orange-200",
    4: "bg-violet-500 border-violet-200",
};

const FRETS = [1, 2, 3, 4, 5];

interface GuitarStudioGameProps {
    config: GuitarStudioConfig;
    liveMode: boolean;
    onComplete: (result: { score: number; total: number; stars: number }) => void;
}

export function GuitarStudioGame({
    config,
    liveMode,
    onComplete,
}: GuitarStudioGameProps) {
    const sequence = useMemo(() => config.sequence ?? [], [config.sequence]);
    const chordNames = useMemo(
        () => (config.chords?.length ? config.chords : ["C", "G", "D", "Em", "Am"]),
        [config.chords]
    );

    const [mode, setMode] = useState<GuitarMode>(config.defaultMode ?? "teach");
    const [selectedChord, setSelectedChord] = useState<string | null>(null);
    const [vibrating, setVibrating] = useState<Record<number, number>>({});
    const [lastNote, setLastNote] = useState<string>("Pluck any string or pick a chord");

    // Follow-the-glow state
    const [stepIdx, setStepIdx] = useState(0);
    const [mistakes, setMistakes] = useState(0);
    const [feedback, setFeedback] = useState<string | null>(null);

    // Ear-match state (6 open strings challenge)
    const [earQueue] = useState<number[]>(() => [5, 4, 3, 2, 1, 0].sort(() => Math.random() - 0.5));
    const [earIdx, setEarIdx] = useState(0);
    const [earMistakes, setEarMistakes] = useState(0);

    const isSwipingRef = useRef(false);
    const lastSwipedStringRef = useRef<number | null>(null);
    const pendingTimersRef = useRef<number[]>([]);
    const completedRef = useRef(false);

    const clearPendingTimers = useCallback(() => {
        for (const id of pendingTimersRef.current) window.clearTimeout(id);
        pendingTimersRef.current = [];
    }, []);

    useEffect(() => {
        prewarmGuitarAudio();
        return () => {
            clearPendingTimers();
        };
    }, [clearPendingTimers]);

    useEffect(() => {
        if (config.defaultMode === "ear" && earQueue[0] !== undefined) {
            const id = window.setTimeout(() => {
                pluckGuitarNote(GUITAR_STRINGS[earQueue[0]].openMidi, 0.9);
            }, 220);
            pendingTimersRef.current.push(id);
            return () => window.clearTimeout(id);
        }
    }, [config.defaultMode, earQueue]);

    const triggerVibration = useCallback((stringIndex: number) => {
        setVibrating((prev) => ({ ...prev, [stringIndex]: (prev[stringIndex] ?? 0) + 1 }));
    }, []);

    const activeChordDef = selectedChord ? GUITAR_CHORDS[selectedChord] ?? null : null;

    const handlePluck = useCallback(
        (stringIndex: number, fretOverride?: number) => {
            const str = GUITAR_STRINGS[stringIndex];
            if (!str) return;

            let fret = fretOverride ?? 0;
            if (fretOverride === undefined && mode === "teach" && activeChordDef) {
                const chordFret = activeChordDef.frets[stringIndex];
                if (chordFret === -1) {
                    setLastNote(`String ${str.stringNumber} (${str.name}) is muted in ${activeChordDef.label}`);
                    return;
                }
                fret = chordFret;
            }

            const midi = str.openMidi + fret;
            // Fire audio immediately on pointer down (zero latency)
            pluckGuitarNote(midi, 0.9);
            triggerVibration(stringIndex);
            setLastNote(
                `${midiToNoteName(midi)} · String ${str.stringNumber} (${str.name})${
                    fret > 0 ? ` · Fret ${fret}` : " · Open"
                }`
            );

            if (mode === "follow" && sequence[stepIdx] && !completedRef.current) {
                const target = sequence[stepIdx];
                if (target.stringIndex === stringIndex && target.fret === fret) {
                    setFeedback("Spot on! ✨");
                    if (stepIdx + 1 < sequence.length) {
                        setStepIdx((i) => i + 1);
                    } else {
                        completedRef.current = true;
                        playCorrect();
                        const stars = mistakes === 0 ? 3 : mistakes <= 2 ? 2 : 1;
                        const id = window.setTimeout(() => {
                            onComplete({
                                score: Math.max(0, sequence.length - Math.min(mistakes, sequence.length)),
                                total: sequence.length,
                                stars,
                            });
                        }, 550);
                        pendingTimersRef.current.push(id);
                    }
                } else {
                    playWrong();
                    setMistakes((m) => m + 1);
                    setFeedback(`Try ${target.label}!`);
                }
            } else if (mode === "ear" && !completedRef.current) {
                const targetStr = earQueue[earIdx];
                if (stringIndex === targetStr && fret === 0) {
                    playCorrect();
                    setFeedback(`Yes! That was String ${GUITAR_STRINGS[targetStr].stringNumber} (${GUITAR_STRINGS[targetStr].name})!`);
                    if (earIdx + 1 < earQueue.length) {
                        const nextIdx = earIdx + 1;
                        setEarIdx(nextIdx);
                        const id = window.setTimeout(() => {
                            pluckGuitarNote(GUITAR_STRINGS[earQueue[nextIdx]].openMidi, 0.9);
                        }, 550);
                        pendingTimersRef.current.push(id);
                    } else {
                        completedRef.current = true;
                        const stars = earMistakes === 0 ? 3 : earMistakes <= 2 ? 2 : 1;
                        const id = window.setTimeout(() => {
                            onComplete({
                                score: Math.max(0, earQueue.length - Math.min(earMistakes, earQueue.length)),
                                total: earQueue.length,
                                stars,
                            });
                        }, 600);
                        pendingTimersRef.current.push(id);
                    }
                } else {
                    playWrong();
                    setEarMistakes((m) => m + 1);
                    setFeedback(
                        fret > 0
                            ? "Pluck an open string (not a fret)!"
                            : "Listen closely and try another string!"
                    );
                }
            }
        },
        [activeChordDef, earIdx, earMistakes, earQueue, mistakes, mode, onComplete, sequence, stepIdx, triggerVibration]
    );

    const handleStrum = useCallback(
        (direction: "down" | "up" = "down") => {
            const notes: number[] = [];
            const indices: number[] = [];
            // Low E (index 5) down to High e (index 0)
            for (let s = 5; s >= 0; s--) {
                const fret = activeChordDef ? activeChordDef.frets[s] : 0;
                if (fret >= 0) {
                    notes.push(GUITAR_STRINGS[s].openMidi + fret);
                    indices.push(s);
                }
            }
            strumGuitarChord(notes, direction);
            const orderedIndices = direction === "down" ? indices : [...indices].reverse();
            orderedIndices.forEach((s, idx) => {
                setTimeout(() => triggerVibration(s), idx * 22);
            });
            setLastNote(
                activeChordDef
                    ? `Strummed ${activeChordDef.label}`
                    : "Strummed Open Strings (E A D G B e)"
            );
        },
        [activeChordDef, triggerVibration]
    );

    const switchMode = (next: GuitarMode) => {
        clearPendingTimers();
        completedRef.current = false;
        setMode(next);
        setSelectedChord(null);
        setFeedback(null);
        setStepIdx(0);
        setMistakes(0);
        setEarIdx(0);
        setEarMistakes(0);
        if (next === "ear") {
            const id = window.setTimeout(() => {
                pluckGuitarNote(GUITAR_STRINGS[earQueue[0]].openMidi, 0.9);
            }, 180);
            pendingTimersRef.current.push(id);
        }
    };

    const currentTarget = mode === "follow" ? sequence[stepIdx] ?? null : null;

    return (
        <div
            onPointerUp={() => {
                isSwipingRef.current = false;
                lastSwipedStringRef.current = null;
            }}
            onPointerLeave={() => {
                isSwipingRef.current = false;
                lastSwipedStringRef.current = null;
            }}
            className="relative w-full overflow-hidden rounded-[2.25rem] games-glass-strong p-4 sm:p-6 space-y-5 select-none"
        >
            {/* Mode Switcher + Status */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex rounded-full bg-white/80 p-1 border border-white shadow-xs">
                    {(
                        [
                            { id: "teach", label: "Live Teach & Chords", icon: Music },
                            { id: "follow", label: "Follow the Glow", icon: Sparkles },
                            { id: "ear", label: "Ear Match", icon: Ear },
                        ] as const
                    ).map((tab) => (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => switchMode(tab.id)}
                            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                                mode === tab.id
                                    ? "bg-zinc-900 text-white shadow-sm"
                                    : "text-zinc-600 hover:text-zinc-900"
                            }`}
                        >
                            <tab.icon
                                className={`h-3.5 w-3.5 ${
                                    mode === tab.id ? "text-[#f7a38e]" : "text-zinc-400"
                                }`}
                            />
                            {tab.label}
                        </button>
                    ))}
                </div>

                <div className="flex items-center gap-2">
                    <span className="rounded-full bg-white/90 px-3.5 py-1.5 text-xs font-bold text-zinc-700 border border-white shadow-xs">
                        🎸 {lastNote}
                    </span>
                </div>
            </div>

            {/* Mode-Specific Top Bar */}
            {mode === "teach" && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-white/75 px-4 py-3 border border-white">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 mr-1">
                            Chords:
                        </span>
                        <button
                            type="button"
                            onPointerDown={() => setSelectedChord(null)}
                            className={`rounded-full px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                                selectedChord === null
                                    ? "bg-zinc-900 text-white"
                                    : "bg-white text-zinc-700 hover:bg-zinc-100"
                            }`}
                        >
                            Open
                        </button>
                        {chordNames.map((name) => {
                            const chord = GUITAR_CHORDS[name];
                            if (!chord) return null;
                            const active = selectedChord === name;
                            return (
                                <button
                                    key={name}
                                    type="button"
                                    onPointerDown={() => {
                                        setSelectedChord(name);
                                        const midis: number[] = [];
                                        for (let s = 5; s >= 0; s--) {
                                            if (chord.frets[s] >= 0) {
                                                midis.push(GUITAR_STRINGS[s].openMidi + chord.frets[s]);
                                            }
                                        }
                                        strumGuitarChord(midis, "down");
                                        for (let s = 5; s >= 0; s--) {
                                            if (chord.frets[s] >= 0) triggerVibration(s);
                                        }
                                        setLastNote(`Chord: ${chord.label}`);
                                    }}
                                    className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                                        active
                                            ? "bg-[#f27449] text-white shadow-sm"
                                            : "bg-white text-zinc-800 hover:bg-amber-50 border border-zinc-200/70"
                                    }`}
                                >
                                    {chord.name}
                                </button>
                            );
                        })}
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onPointerDown={() => handleStrum("down")}
                            className="rounded-full bg-zinc-900 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-zinc-800 active:scale-95 transition cursor-pointer"
                        >
                            ↓ Strum Down
                        </button>
                        <button
                            type="button"
                            onPointerDown={() => handleStrum("up")}
                            className="rounded-full bg-white border border-zinc-200 px-3.5 py-2 text-xs font-bold text-zinc-800 hover:bg-zinc-50 active:scale-95 transition cursor-pointer"
                        >
                            ↑ Up
                        </button>
                    </div>
                </div>
            )}

            {mode === "follow" && currentTarget && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-white/90 px-5 py-3.5 border border-white shadow-xs">
                    <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#f27449]">
                            Step {stepIdx + 1} of {sequence.length}
                        </p>
                        <h3 className="text-lg font-bold text-zinc-900">
                            Pluck: <span className="text-[#f27449]">{currentTarget.label}</span>
                        </h3>
                    </div>
                    <div className="flex items-center gap-2">
                        {feedback && (
                            <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">
                                {feedback}
                            </span>
                        )}
                        <button
                            type="button"
                            onPointerDown={() =>
                                pluckGuitarNote(
                                    GUITAR_STRINGS[currentTarget.stringIndex].openMidi +
                                        currentTarget.fret,
                                    0.85
                                )
                            }
                            className="inline-flex items-center gap-1.5 rounded-full bg-zinc-900 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
                        >
                            <Volume2 className="h-3.5 w-3.5 text-[#f7a38e]" />
                            Hear Target
                        </button>
                    </div>
                </div>
            )}

            {mode === "ear" && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-white/90 px-5 py-3.5 border border-white shadow-xs">
                    <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                            Ear Challenge {earIdx + 1} of {earQueue.length}
                        </p>
                        <h3 className="text-lg font-bold text-zinc-900">
                            Listen to the sound and pluck the matching open string!
                        </h3>
                    </div>
                    <div className="flex items-center gap-2">
                        {feedback && (
                            <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                                {feedback}
                            </span>
                        )}
                        <button
                            type="button"
                            onPointerDown={() =>
                                pluckGuitarNote(GUITAR_STRINGS[earQueue[earIdx]].openMidi, 0.9)
                            }
                            className="inline-flex items-center gap-1.5 rounded-full bg-[#f27449] px-4 py-2 text-xs font-bold text-white shadow-sm cursor-pointer active:scale-95"
                        >
                            <Volume2 className="h-4 w-4" />
                            Replay Sound
                        </button>
                    </div>
                </div>
            )}

            {/* PHOTOREALISTIC ACOUSTIC GUITAR NECK + SOUNDHOLE */}
            <div className="relative overflow-x-auto pb-2">
                <div className="relative min-w-[720px] rounded-[1.75rem] bg-gradient-to-b from-[#3b2216] via-[#2c1810] to-[#1e100a] p-3 shadow-2xl border-4 border-[#5a3725]">
                    {/* Fret Number Header */}
                    <div className="grid grid-cols-[72px_repeat(5,1fr)_160px] mb-1.5 px-1 text-[10px] font-bold uppercase tracking-widest text-amber-200/70">
                        <span className="text-center">Open</span>
                        {FRETS.map((f) => (
                            <span key={f} className="text-center">
                                Fret {f}
                            </span>
                        ))}
                        <span className="text-center">Strum Zone</span>
                    </div>

                    {/* Rosewood Fretboard + Spruce Body */}
                    <div className="relative grid grid-cols-[72px_repeat(5,1fr)_160px] rounded-2xl overflow-hidden shadow-inner">
                        {/* Open / Nut Column */}
                        <div className="relative bg-gradient-to-r from-[#1d120c] to-[#2c1a11] border-r-[8px] border-[#f4ead7]" />

                        {/* Frets 1..5 Rosewood */}
                        {FRETS.map((fret) => (
                            <div
                                key={fret}
                                className="relative h-[264px] bg-gradient-to-b from-[#4c2c1d] via-[#3c2115] to-[#2e180f] border-r-[3px] border-zinc-300/75"
                            >
                                {/* Pearloid Inlay Dots on Frets 3 and 5 */}
                                {(fret === 3 || fret === 5) && (
                                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                                        <span className="h-4 w-4 rounded-full bg-gradient-to-br from-amber-50 via-stone-200 to-amber-100/70 shadow-inner opacity-80" />
                                    </div>
                                )}
                            </div>
                        ))}

                        {/* Acoustic Spruce Soundhole Right Body */}
                        <div className="relative h-[264px] bg-gradient-to-br from-[#e7b77a] via-[#d79b56] to-[#b87836] flex items-center justify-center overflow-hidden">
                            {/* Concentric Rosette & Soundhole */}
                            <div className="h-44 w-44 rounded-full border-[6px] border-[#4b2714]/70 bg-[#1a0d07] shadow-[inset_0_12px_28px_rgba(0,0,0,0.9)] ring-4 ring-amber-200/50 translate-x-6" />
                        </div>

                        {/* 6 INTERACTIVE METALLIC STRINGS OVERLAY */}
                        <div className="absolute inset-0 flex flex-col justify-between py-5">
                            {GUITAR_STRINGS.map((str) => {
                                const vibKey = vibrating[str.index] ?? 0;
                                const chordFret = activeChordDef
                                    ? activeChordDef.frets[str.index]
                                    : null;
                                const chordFinger = activeChordDef
                                    ? activeChordDef.fingers[str.index]
                                    : 0;
                                const isMuted = chordFret === -1;

                                return (
                                    <div
                                        key={str.index}
                                        className="relative grid grid-cols-[72px_repeat(5,1fr)_160px] items-center h-9"
                                    >
                                        {/* Animated Vibrating Metallic String Line */}
                                        <motion.div
                                            key={vibKey}
                                            animate={
                                                vibKey > 0
                                                    ? {
                                                          y: [0, -2.5, 2.5, -1.8, 1.8, -0.8, 0],
                                                          filter: [
                                                              "drop-shadow(0 0 8px rgba(251,191,36,0.95))",
                                                              "drop-shadow(0 0 0px rgba(251,191,36,0))",
                                                          ],
                                                      }
                                                    : undefined
                                            }
                                            transition={{ duration: 0.42, ease: "easeOut" }}
                                            style={{
                                                height: `${str.thicknessPx}px`,
                                                background: `linear-gradient(180deg, #ffffff 0%, ${str.color} 55%, #78350f 100%)`,
                                            }}
                                            className={`pointer-events-none absolute left-4 right-2 z-10 rounded-full shadow-sm ${
                                                isMuted ? "opacity-35" : "opacity-100"
                                            }`}
                                        />

                                        {/* Open String Pluck Button */}
                                        <button
                                            type="button"
                                            onPointerDown={() => handlePluck(str.index, 0)}
                                            className="relative z-20 mx-auto flex h-8 w-11 items-center justify-center rounded-full bg-zinc-900/90 border border-amber-200/40 text-xs font-black text-amber-100 hover:bg-amber-500 hover:text-zinc-950 active:scale-90 transition cursor-pointer shadow"
                                            title={`Pluck open ${str.name} string`}
                                        >
                                            {isMuted ? (
                                                <span className="text-rose-400">×</span>
                                            ) : (
                                                <>
                                                    {liveMode ? `${str.stringNumber}·` : ""}
                                                    {str.name}
                                                </>
                                            )}
                                            {currentTarget?.stringIndex === str.index &&
                                                currentTarget.fret === 0 && (
                                                    <span className="pointer-events-none absolute -inset-1 rounded-full border-2 border-amber-300 animate-ping" />
                                                )}
                                        </button>

                                        {/* Frets 1..5 Interactive Hit Targets */}
                                        {FRETS.map((fret) => {
                                            const isChordDot = chordFret === fret;
                                            const isTarget =
                                                currentTarget?.stringIndex === str.index &&
                                                currentTarget.fret === fret;
                                            return (
                                                <button
                                                    key={fret}
                                                    type="button"
                                                    onPointerDown={() =>
                                                        handlePluck(str.index, fret)
                                                    }
                                                    className="relative z-20 h-9 w-full flex items-center justify-center group cursor-pointer focus:outline-none"
                                                    title={`String ${str.stringNumber} Fret ${fret} (${midiToNoteName(str.openMidi + fret)})`}
                                                >
                                                    {isTarget && (
                                                        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-400 text-zinc-950 text-[11px] font-black shadow-lg ring-4 ring-amber-300/60 animate-pulse">
                                                            ★
                                                        </span>
                                                    )}
                                                    {!isTarget && isChordDot && (
                                                        <span
                                                            className={`flex h-7 w-7 items-center justify-center rounded-full border-2 text-xs font-black text-white shadow-lg ${
                                                                FINGER_COLORS[chordFinger] ??
                                                                "bg-[#f27449] border-white"
                                                            }`}
                                                        >
                                                            {chordFinger || "•"}
                                                        </span>
                                                    )}
                                                    {!isTarget && !isChordDot && (
                                                        <span className="h-6 w-6 rounded-full bg-white/0 group-hover:bg-amber-200/30 transition" />
                                                    )}
                                                </button>
                                            );
                                        })}

                                        {/* Soundhole Swipe-to-Strum Hit Zone */}
                                        <div
                                            onPointerDown={() => {
                                                isSwipingRef.current = true;
                                                lastSwipedStringRef.current = str.index;
                                                handlePluck(str.index);
                                            }}
                                            onPointerEnter={() => {
                                                if (
                                                    isSwipingRef.current &&
                                                    lastSwipedStringRef.current !== str.index
                                                ) {
                                                    lastSwipedStringRef.current = str.index;
                                                    handlePluck(str.index);
                                                }
                                            }}
                                            className="relative z-20 h-9 w-full cursor-pointer flex items-center justify-end pr-4"
                                            title="Click or swipe across strings to strum!"
                                        />
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Finger Legend */}
                    {mode === "teach" && activeChordDef && (
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-2 text-xs text-amber-100/90">
                            <span className="font-bold">
                                Active Chord: {activeChordDef.label} (Click or swipe across the soundhole to strum!)
                            </span>
                            <div className="flex items-center gap-3 text-[11px] font-bold">
                                <span className="flex items-center gap-1">
                                    <i className="inline-block h-3 w-3 rounded-full bg-sky-500" /> 1 Index
                                </span>
                                <span className="flex items-center gap-1">
                                    <i className="inline-block h-3 w-3 rounded-full bg-emerald-500" /> 2 Middle
                                </span>
                                <span className="flex items-center gap-1">
                                    <i className="inline-block h-3 w-3 rounded-full bg-[#f27449]" /> 3 Ring
                                </span>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
