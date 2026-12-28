"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Ear, Music, Sparkles, Volume2 } from "lucide-react";
import type { PianoStudioConfig } from "@/lib/games/types";
import {
    midiToNoteName,
    PIANO_CHORDS,
    playPianoChord,
    playPianoNote,
    SARGAM_MAP,
    SOLFEGE_MAP,
} from "@/lib/games/music-audio";
import { playCorrect, playWrong } from "@/lib/games/sound";

type PianoMode = "teach" | "follow" | "ear";
type LabelStyle = "letters" | "solfege" | "sargam" | "off";

interface KeyDef {
    midi: number;
    note: string;
    isBlack: boolean;
    whiteIndex: number; // 0..14 for white keys; left white key index for black keys
    kbKey?: string;
}

// 2 full octaves: C4 (60) to C6 (84)
const KEYBOARD_KEYS: KeyDef[] = [
    { midi: 60, note: "C", isBlack: false, whiteIndex: 0, kbKey: "A" },
    { midi: 61, note: "C#", isBlack: true, whiteIndex: 0, kbKey: "W" },
    { midi: 62, note: "D", isBlack: false, whiteIndex: 1, kbKey: "S" },
    { midi: 63, note: "D#", isBlack: true, whiteIndex: 1, kbKey: "E" },
    { midi: 64, note: "E", isBlack: false, whiteIndex: 2, kbKey: "D" },
    { midi: 65, note: "F", isBlack: false, whiteIndex: 3, kbKey: "F" },
    { midi: 66, note: "F#", isBlack: true, whiteIndex: 3, kbKey: "T" },
    { midi: 67, note: "G", isBlack: false, whiteIndex: 4, kbKey: "G" },
    { midi: 68, note: "G#", isBlack: true, whiteIndex: 4, kbKey: "Y" },
    { midi: 69, note: "A", isBlack: false, whiteIndex: 5, kbKey: "H" },
    { midi: 70, note: "A#", isBlack: true, whiteIndex: 5, kbKey: "U" },
    { midi: 71, note: "B", isBlack: false, whiteIndex: 6, kbKey: "J" },
    { midi: 72, note: "C", isBlack: false, whiteIndex: 7, kbKey: "K" },
    { midi: 73, note: "C#", isBlack: true, whiteIndex: 7, kbKey: "O" },
    { midi: 74, note: "D", isBlack: false, whiteIndex: 8, kbKey: "L" },
    { midi: 75, note: "D#", isBlack: true, whiteIndex: 8, kbKey: "P" },
    { midi: 76, note: "E", isBlack: false, whiteIndex: 9, kbKey: ";" },
    { midi: 77, note: "F", isBlack: false, whiteIndex: 10 },
    { midi: 78, note: "F#", isBlack: true, whiteIndex: 10 },
    { midi: 79, note: "G", isBlack: false, whiteIndex: 11 },
    { midi: 80, note: "G#", isBlack: true, whiteIndex: 11 },
    { midi: 81, note: "A", isBlack: false, whiteIndex: 12 },
    { midi: 82, note: "A#", isBlack: true, whiteIndex: 12 },
    { midi: 83, note: "B", isBlack: false, whiteIndex: 13 },
    { midi: 84, note: "C", isBlack: false, whiteIndex: 14 },
];

const WHITE_KEYS = KEYBOARD_KEYS.filter((k) => !k.isBlack);
const BLACK_KEYS = KEYBOARD_KEYS.filter((k) => k.isBlack);

const KB_TO_MIDI: Record<string, number> = {};
for (const k of KEYBOARD_KEYS) {
    if (k.kbKey) KB_TO_MIDI[k.kbKey.toLowerCase()] = k.midi;
}

function formatKeyLabel(note: string, style: LabelStyle): string {
    if (style === "off") return "";
    if (style === "solfege") return SOLFEGE_MAP[note] ?? note;
    if (style === "sargam") return SARGAM_MAP[note] ?? note;
    return note;
}

interface PianoStudioGameProps {
    config: PianoStudioConfig;
    liveMode: boolean;
    onComplete: (result: { score: number; total: number; stars: number }) => void;
}

export function PianoStudioGame({
    config,
    liveMode,
    onComplete,
}: PianoStudioGameProps) {
    const sequence = useMemo(() => config.sequence ?? [], [config.sequence]);

    const [mode, setMode] = useState<PianoMode>(config.defaultMode ?? "teach");
    const [labelStyle, setLabelStyle] = useState<LabelStyle>(config.labelStyle ?? "letters");
    const [pressedMidis, setPressedMidis] = useState<Set<number>>(new Set());
    const [lastNote, setLastNote] = useState<string>("Press any key or use your laptop keyboard");

    // Follow-the-glow state
    const [stepIdx, setStepIdx] = useState(0);
    const [mistakes, setMistakes] = useState(0);
    const [feedback, setFeedback] = useState<string | null>(null);

    // Ear match (C4 major scale notes)
    const [earQueue] = useState<number[]>(() =>
        [60, 62, 64, 65, 67, 69, 71, 72].sort(() => Math.random() - 0.5).slice(0, 6)
    );
    const [earIdx, setEarIdx] = useState(0);
    const [earMistakes, setEarMistakes] = useState(0);

    const releaseTimersRef = useRef<Map<number, number>>(new Map());
    const demoTimersRef = useRef<number[]>([]);
    const pendingTimersRef = useRef<number[]>([]);
    const completedRef = useRef(false);

    const clearDemoTimers = useCallback(() => {
        for (const id of demoTimersRef.current) window.clearTimeout(id);
        demoTimersRef.current = [];
    }, []);

    const clearPendingTimers = useCallback(() => {
        for (const id of pendingTimersRef.current) window.clearTimeout(id);
        pendingTimersRef.current = [];
    }, []);

    useEffect(() => {
        const releaseTimers = releaseTimersRef.current;
        return () => {
            clearDemoTimers();
            clearPendingTimers();
            for (const id of releaseTimers.values()) window.clearTimeout(id);
            releaseTimers.clear();
        };
    }, [clearDemoTimers, clearPendingTimers]);

    useEffect(() => {
        if (config.defaultMode === "ear" && earQueue[0] !== undefined) {
            const id = window.setTimeout(() => playPianoNote(earQueue[0], 0.9), 220);
            pendingTimersRef.current.push(id);
            return () => window.clearTimeout(id);
        }
    }, [config.defaultMode, earQueue]);

    const flashKey = useCallback((midi: number, durationMs = 240) => {
        setPressedMidis((prev) => {
            const next = new Set(prev);
            next.add(midi);
            return next;
        });
        const existing = releaseTimersRef.current.get(midi);
        if (existing) window.clearTimeout(existing);
        const timer = window.setTimeout(() => {
            setPressedMidis((prev) => {
                const next = new Set(prev);
                next.delete(midi);
                return next;
            });
            releaseTimersRef.current.delete(midi);
        }, durationMs);
        releaseTimersRef.current.set(midi, timer);
    }, []);

    const handlePressKey = useCallback(
        (midi: number) => {
            // Instant zero-latency piano audio
            playPianoNote(midi, 0.88);
            flashKey(midi);
            setLastNote(midiToNoteName(midi));

            if (mode === "follow" && sequence[stepIdx] && !completedRef.current) {
                const target = sequence[stepIdx];
                if (target.midi === midi) {
                    setFeedback("Beautiful! ✨");
                    if (stepIdx + 1 < sequence.length) {
                        setStepIdx((i) => i + 1);
                    } else {
                        completedRef.current = true;
                        playCorrect();
                        const stars = mistakes === 0 ? 3 : mistakes <= 3 ? 2 : 1;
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
                    setFeedback(`Try ${midiToNoteName(target.midi)}!`);
                }
            } else if (mode === "ear" && !completedRef.current) {
                const targetMidi = earQueue[earIdx];
                if (midi === targetMidi) {
                    playCorrect();
                    setFeedback(`Yes! That was ${midiToNoteName(targetMidi)}!`);
                    if (earIdx + 1 < earQueue.length) {
                        const nextIdx = earIdx + 1;
                        setEarIdx(nextIdx);
                        const id = window.setTimeout(() => playPianoNote(earQueue[nextIdx], 0.9), 520);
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
                    setFeedback("Listen again and try another key!");
                }
            }
        },
        [earIdx, earMistakes, earQueue, flashKey, mistakes, mode, onComplete, sequence, stepIdx]
    );

    // Zero-latency laptop keyboard support
    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
            const tag = (e.target as HTMLElement | null)?.tagName;
            if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
            const midi = KB_TO_MIDI[e.key.toLowerCase()];
            if (midi !== undefined) {
                e.preventDefault();
                handlePressKey(midi);
            }
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [handlePressKey]);

    const switchMode = (next: PianoMode) => {
        clearDemoTimers();
        clearPendingTimers();
        completedRef.current = false;
        setMode(next);
        setFeedback(null);
        setStepIdx(0);
        setMistakes(0);
        setEarIdx(0);
        setEarMistakes(0);
        if (next === "ear") {
            const id = window.setTimeout(() => playPianoNote(earQueue[0], 0.9), 180);
            pendingTimersRef.current.push(id);
        }
    };

    const playDemoSong = () => {
        clearDemoTimers();
        sequence.forEach((step, idx) => {
            const id = window.setTimeout(() => {
                playPianoNote(step.midi, 0.8);
                flashKey(step.midi, 320);
            }, idx * 380);
            demoTimersRef.current.push(id);
        });
    };

    const targetMidi = mode === "follow" ? sequence[stepIdx]?.midi ?? null : null;

    return (
        <div className="relative w-full overflow-hidden rounded-[2.25rem] games-glass-strong p-4 sm:p-6 space-y-5 select-none">
            {/* Top Controls Row */}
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

                {/* Label System Toggle (Western / Solfege / Indian Classical Sargam) */}
                <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex rounded-full bg-white/80 p-1 border border-white text-[11px] font-bold">
                        {(
                            [
                                { id: "letters", label: "C D E" },
                                { id: "solfege", label: "Do Re Mi" },
                                { id: "sargam", label: "Sa Re Ga" },
                                { id: "off", label: "Hide" },
                            ] as const
                        ).map((opt) => (
                            <button
                                key={opt.id}
                                type="button"
                                onClick={() => setLabelStyle(opt.id)}
                                className={`rounded-full px-2.5 py-1 transition cursor-pointer ${
                                    labelStyle === opt.id
                                        ? "bg-[#f27449] text-white"
                                        : "text-zinc-600 hover:text-zinc-900"
                                }`}
                            >
                                {opt.label}
                            </button>
                        ))}
                    </div>
                    <span className="rounded-full bg-white/90 px-3 py-1.5 text-xs font-bold text-zinc-700 border border-white">
                        🎹 {lastNote}
                    </span>
                </div>
            </div>

            {/* Mode-Specific Bar */}
            {mode === "teach" && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-white/75 px-4 py-3 border border-white">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 mr-1">
                            Quick Chords:
                        </span>
                        {PIANO_CHORDS.map((chord) => (
                            <button
                                key={chord.name}
                                type="button"
                                onPointerDown={() => {
                                    playPianoChord(chord.midis);
                                    chord.midis.forEach((m) => flashKey(m, 420));
                                    setLastNote(chord.label);
                                }}
                                className="rounded-full bg-white border border-zinc-200/80 px-3.5 py-1.5 text-xs font-bold text-zinc-800 hover:bg-indigo-50 hover:border-indigo-200 active:scale-95 transition cursor-pointer"
                            >
                                {chord.name}
                            </button>
                        ))}
                    </div>
                    <span className="text-[11px] font-semibold text-zinc-500">
                        Laptop keys: <code>A–;</code> play C4–E5
                    </span>
                </div>
            )}

            {mode === "follow" && sequence.length > 0 && (
                <div className="rounded-3xl bg-white/90 px-5 py-3.5 border border-white shadow-xs space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <p className="text-[11px] font-bold uppercase tracking-wider text-[#f27449]">
                                {config.songTitle || "Melody Trainer"} · Note {stepIdx + 1} of{" "}
                                {sequence.length}
                            </p>
                            {feedback && (
                                <p className="text-xs font-bold text-emerald-700">{feedback}</p>
                            )}
                        </div>
                        <button
                            type="button"
                            onPointerDown={playDemoSong}
                            className="inline-flex items-center gap-1.5 rounded-full bg-zinc-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-zinc-800 active:scale-95 transition cursor-pointer"
                        >
                            <Volume2 className="h-3.5 w-3.5 text-[#f7a38e]" />
                            Listen to Melody
                        </button>
                    </div>

                    {/* Scrolling Note Ribbon */}
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                        {sequence.map((s, idx) => {
                            const done = idx < stepIdx;
                            const active = idx === stepIdx;
                            return (
                                <span
                                    key={s.id}
                                    className={`shrink-0 rounded-xl px-2.5 py-1 text-xs font-bold transition ${
                                        active
                                            ? "bg-[#f27449] text-white shadow scale-105"
                                            : done
                                              ? "bg-emerald-100 text-emerald-800"
                                              : "bg-zinc-100 text-zinc-500"
                                    }`}
                                >
                                    {midiToNoteName(s.midi)}
                                    {s.lyric ? ` · ${s.lyric}` : ""}
                                </span>
                            );
                        })}
                    </div>
                </div>
            )}

            {mode === "ear" && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-white/90 px-5 py-3.5 border border-white shadow-xs">
                    <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                            Ear Challenge {earIdx + 1} of {earQueue.length}
                        </p>
                        <h3 className="text-base sm:text-lg font-bold text-zinc-900">
                            Listen to the piano note and press the matching white key (C4–C5)!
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
                            onPointerDown={() => playPianoNote(earQueue[earIdx], 0.9)}
                            className="inline-flex items-center gap-1.5 rounded-full bg-[#f27449] px-4 py-2 text-xs font-bold text-white shadow-sm cursor-pointer active:scale-95"
                        >
                            <Volume2 className="h-4 w-4" />
                            Replay Note
                        </button>
                    </div>
                </div>
            )}

            {/* PHOTOREALISTIC CONCERT GRAND PIANO KEYBOARD */}
            <div className="overflow-x-auto pb-2">
                <div className="relative min-w-[740px] rounded-[1.75rem] bg-gradient-to-b from-[#1a1a1f] via-[#111115] to-[#0a0a0d] p-3 pt-4 shadow-2xl border-2 border-zinc-700/70">
                    {/* Top Ebony Fallboard + Crimson Felt Strip */}
                    <div className="mb-1 flex items-center justify-between px-4 pb-2">
                        <span className="text-[11px] font-bold tracking-[0.22em] uppercase text-amber-200/80">
                            EdHorizon Grand
                        </span>
                        <span className="text-[10px] font-semibold text-zinc-400">
                            2 Octaves · C4 – C6 · Zero-Latency Synth
                        </span>
                    </div>
                    <div className="h-1.5 w-full rounded-t-sm bg-gradient-to-r from-rose-900 via-red-700 to-rose-900 shadow-inner" />

                    {/* Keys Bed */}
                    <div className="relative flex h-60 w-full bg-zinc-950 rounded-b-xl overflow-hidden">
                        {/* 15 Ivory White Keys */}
                        {WHITE_KEYS.map((key, idx) => {
                            const isPressed = pressedMidis.has(key.midi);
                            const isTarget = targetMidi === key.midi;
                            const label = formatKeyLabel(key.note, labelStyle);

                            return (
                                <button
                                    key={key.midi}
                                    type="button"
                                    onPointerDown={() => handlePressKey(key.midi)}
                                    className={`relative flex-1 h-full border-r border-zinc-300/90 last:border-r-0 rounded-b-lg flex flex-col items-center justify-end pb-3.5 transition-transform duration-75 cursor-pointer focus:outline-none ${
                                        isPressed
                                            ? "translate-y-[3px] bg-gradient-to-b from-amber-50 to-[#ffe0d3] shadow-[inset_0_4px_10px_rgba(0,0,0,0.18)]"
                                            : isTarget
                                              ? "bg-gradient-to-b from-white via-amber-50 to-amber-200 shadow-[inset_0_-8px_0_#f59e0b]"
                                              : "bg-gradient-to-b from-[#ffffff] via-[#fafaf9] to-[#ecece9] shadow-[inset_0_-8px_0_#d4d4d8] hover:to-[#f4f4f2]"
                                    }`}
                                >
                                    {isTarget && (
                                        <span className="mb-auto mt-3 flex h-6 w-6 items-center justify-center rounded-full bg-[#f27449] text-[10px] font-black text-white shadow animate-bounce">
                                            ★
                                        </span>
                                    )}
                                    {liveMode && (
                                        <span className="mb-1 text-[10px] font-extrabold text-zinc-400">
                                            {idx + 1}
                                        </span>
                                    )}
                                    {label && (
                                        <span
                                            className={`text-xs sm:text-sm font-black ${
                                                isTarget || isPressed
                                                    ? "text-[#e2572d]"
                                                    : "text-zinc-700"
                                            }`}
                                        >
                                            {label}
                                        </span>
                                    )}
                                </button>
                            );
                        })}

                        {/* 10 Glossy Ebony Black Keys */}
                        {BLACK_KEYS.map((key) => {
                            const isPressed = pressedMidis.has(key.midi);
                            const isTarget = targetMidi === key.midi;
                            // Position accurately between white keys (15 white keys total)
                            const leftPercent = ((key.whiteIndex + 0.67) / 15) * 100;
                            const widthPercent = (0.64 / 15) * 100;

                            return (
                                <button
                                    key={key.midi}
                                    type="button"
                                    onPointerDown={(e) => {
                                        e.stopPropagation();
                                        handlePressKey(key.midi);
                                    }}
                                    style={{
                                        left: `${leftPercent}%`,
                                        width: `${widthPercent}%`,
                                    }}
                                    className={`absolute top-0 z-20 h-[62%] rounded-b-lg flex flex-col items-center justify-end pb-2.5 transition-transform duration-75 cursor-pointer focus:outline-none ${
                                        isPressed
                                            ? "translate-y-[2px] bg-gradient-to-b from-zinc-700 to-zinc-900 shadow-md ring-2 ring-[#f27449]"
                                            : isTarget
                                              ? "bg-gradient-to-b from-[#f27449] to-rose-700 shadow-lg ring-2 ring-amber-300"
                                              : "bg-gradient-to-b from-zinc-700 via-zinc-900 to-black shadow-[0_6px_12px_rgba(0,0,0,0.55),inset_0_-4px_0_rgba(255,255,255,0.12)] hover:from-zinc-600"
                                    }`}
                                >
                                    {labelStyle !== "off" && (
                                        <span className="text-[10px] font-bold text-zinc-300">
                                            {formatKeyLabel(key.note, labelStyle)}
                                        </span>
                                    )}
                                </button>
                            );
                        })}
                    </div>
                </div>
            </div>
        </div>
    );
}
