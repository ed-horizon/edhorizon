"use client";

import { isSoundMuted } from "./sound";

// Ultra-low-latency acoustic Guitar (Karplus-Strong physical modeling)
// & Concert Grand Piano synthesizer using Web Audio API with cached buffers.

let musicCtx: AudioContext | null = null;
let masterCompressor: DynamicsCompressorNode | null = null;
const guitarBufferCache = new Map<number, AudioBuffer>();

function getMusicContext(): { ctx: AudioContext; out: AudioNode } | null {
    if (typeof window === "undefined" || isSoundMuted()) return null;
    if (!musicCtx) {
        const AudioContextClass =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioContextClass) return null;
        musicCtx = new AudioContextClass({ latencyHint: "interactive" });
        masterCompressor = musicCtx.createDynamicsCompressor();
        masterCompressor.threshold.setValueAtTime(-14, musicCtx.currentTime);
        masterCompressor.knee.setValueAtTime(18, musicCtx.currentTime);
        masterCompressor.ratio.setValueAtTime(4, musicCtx.currentTime);
        masterCompressor.attack.setValueAtTime(0.002, musicCtx.currentTime);
        masterCompressor.release.setValueAtTime(0.15, musicCtx.currentTime);
        masterCompressor.connect(musicCtx.destination);
    }
    if (musicCtx.state === "suspended") {
        musicCtx.resume().catch(() => {});
    }
    return { ctx: musicCtx, out: masterCompressor ?? musicCtx.destination };
}

export function midiToFreq(midi: number): number {
    return 440 * Math.pow(2, (midi - 69) / 12);
}

const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

export function midiToNoteName(midi: number): string {
    const octave = Math.floor(midi / 12) - 1;
    return `${NOTE_NAMES[((midi % 12) + 12) % 12]}${octave}`;
}

export const SOLFEGE_MAP: Record<string, string> = {
    C: "Do",
    "C#": "Di",
    D: "Re",
    "D#": "Ri",
    E: "Mi",
    F: "Fa",
    "F#": "Fi",
    G: "Sol",
    "G#": "Si",
    A: "La",
    "A#": "Li",
    B: "Ti",
};

export const SARGAM_MAP: Record<string, string> = {
    C: "Sa",
    "C#": "re",
    D: "Re",
    "D#": "ga",
    E: "Ga",
    F: "Ma",
    "F#": "MA",
    G: "Pa",
    "G#": "dha",
    A: "Dha",
    "A#": "ni",
    B: "Ni",
};

/**
 * Generates and caches a realistic plucked acoustic guitar string waveform
 * via Karplus-Strong physical modeling. Takes <0.3ms to synthesize once,
 * then plays back with hardware-level <2ms latency.
 */
function getGuitarBuffer(ctx: AudioContext, midi: number): AudioBuffer {
    const cached = guitarBufferCache.get(midi);
    if (cached && cached.sampleRate === ctx.sampleRate) return cached;

    const sampleRate = ctx.sampleRate;
    const durationSec = 2.4;
    const length = Math.floor(sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);

    const freq = midiToFreq(midi);
    const period = Math.max(16, Math.round(sampleRate / freq));
    const ring = new Float32Array(period);

    // Warm shaped noise excitation (pick pluck)
    let prevNoise = 0;
    for (let i = 0; i < period; i++) {
        const white = Math.random() * 2 - 1;
        // One-pole low-pass for warm nylon/steel acoustic body tone
        const warm = 0.55 * white + 0.45 * prevNoise;
        prevNoise = warm;
        ring[i] = warm;
    }

    // Damping factor tuned by pitch so bass strings ring warmly and treble decays naturally
    const decay = midi < 52 ? 0.9968 : midi < 62 ? 0.9956 : 0.9942;
    let ptr = 0;
    for (let i = 0; i < length; i++) {
        const current = ring[ptr];
        const next = ring[(ptr + 1) % period];
        const filtered = 0.5 * (current + next) * decay;
        ring[ptr] = filtered;
        ptr = (ptr + 1) % period;

        // Smooth micro-fade-in (1.5ms) and end tail fade to eliminate clicks
        const fadeIn = i < 64 ? i / 64 : 1;
        const fadeOut = i > length - 4000 ? (length - i) / 4000 : 1;
        data[i] = current * fadeIn * fadeOut;
    }

    guitarBufferCache.set(midi, buffer);
    return buffer;
}

/** Pre-warms common guitar note buffers so the very first pluck has zero synthesis delay. */
export function prewarmGuitarAudio() {
    const engine = getMusicContext();
    if (!engine) return;
    const openAndCommon = [40, 41, 42, 43, 45, 47, 48, 50, 52, 53, 55, 57, 59, 60, 62, 64, 65, 67];
    for (const midi of openAndCommon) {
        getGuitarBuffer(engine.ctx, midi);
    }
}

export function pluckGuitarNote(midi: number, velocity = 0.85, delaySec = 0) {
    const engine = getMusicContext();
    if (!engine) return;
    const { ctx, out } = engine;
    const now = ctx.currentTime + delaySec;

    const src = ctx.createBufferSource();
    src.buffer = getGuitarBuffer(ctx, midi);

    // Subtle acoustic body EQ warmth
    const bodyFilter = ctx.createBiquadFilter();
    bodyFilter.type = "lowshelf";
    bodyFilter.frequency.setValueAtTime(240, now);
    bodyFilter.gain.setValueAtTime(3.5, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(Math.min(1, Math.max(0.15, velocity)) * 0.72, now);

    src.connect(bodyFilter);
    bodyFilter.connect(gain);
    gain.connect(out);
    src.start(now);
}

export function strumGuitarChord(midis: number[], direction: "down" | "up" = "down") {
    const ordered = direction === "down" ? midis : [...midis].reverse();
    ordered.forEach((midi, idx) => {
        pluckGuitarNote(midi, 0.78 - idx * 0.03, idx * 0.022);
    });
}

/**
 * Zero-latency Concert Grand Piano voice using harmonic additive synthesis
 * + velocity-shaped low-pass filter + subtle hammer transient.
 */
export function playPianoNote(midi: number, velocity = 0.85, delaySec = 0) {
    const engine = getMusicContext();
    if (!engine) return;
    const { ctx, out } = engine;
    const now = ctx.currentTime + delaySec;
    const freq = midiToFreq(midi);

    const masterGain = ctx.createGain();
    const peak = Math.min(1, Math.max(0.2, velocity)) * 0.34;
    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.gain.linearRampToValueAtTime(peak, now + 0.006);
    masterGain.gain.exponentialRampToValueAtTime(peak * 0.42, now + 0.28);
    masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.1);

    // Dynamic low-pass mimics piano hammer brightness fading into warm sustain
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(Math.min(7200, freq * 9), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(650, freq * 2.2), now + 0.9);
    filter.Q.setValueAtTime(0.8, now);

    // 3 rich harmonics (slight detune for grand piano unison shimmer)
    const partials: { mult: number; detune: number; amp: number; type: OscillatorType }[] = [
        { mult: 1, detune: -1.5, amp: 0.62, type: "triangle" },
        { mult: 1, detune: 1.5, amp: 0.42, type: "sine" },
        { mult: 2, detune: 0, amp: 0.26, type: "sine" },
        { mult: 3, detune: 0, amp: 0.1, type: "sine" },
    ];

    for (const p of partials) {
        const osc = ctx.createOscillator();
        const pGain = ctx.createGain();
        osc.type = p.type;
        osc.frequency.setValueAtTime(freq * p.mult, now);
        osc.detune.setValueAtTime(p.detune, now);
        pGain.gain.setValueAtTime(p.amp, now);
        osc.connect(pGain);
        pGain.connect(filter);
        osc.start(now);
        osc.stop(now + 2.15);
    }

    filter.connect(masterGain);
    masterGain.connect(out);
}

export function playPianoChord(midis: number[]) {
    midis.forEach((midi, i) => playPianoNote(midi, 0.72, i * 0.015));
}

// Standard 6-string guitar tuning: index 0 = High e (thin, top visually), index 5 = Low E (thick, bottom visually)
export interface GuitarStringDef {
    index: number; // 0 (top high e) to 5 (bottom low E)
    stringNumber: number; // 1 (high e) to 6 (low E)
    name: string;
    openMidi: number;
    thicknessPx: number;
    color: string;
}

export const GUITAR_STRINGS: GuitarStringDef[] = [
    { index: 0, stringNumber: 1, name: "e", openMidi: 64, thicknessPx: 1.5, color: "#e2e8f0" },
    { index: 1, stringNumber: 2, name: "B", openMidi: 59, thicknessPx: 2.0, color: "#e2e8f0" },
    { index: 2, stringNumber: 3, name: "G", openMidi: 55, thicknessPx: 2.5, color: "#fde68a" },
    { index: 3, stringNumber: 4, name: "D", openMidi: 50, thicknessPx: 3.1, color: "#fcd34d" },
    { index: 4, stringNumber: 5, name: "A", openMidi: 45, thicknessPx: 3.8, color: "#f59e0b" },
    { index: 5, stringNumber: 6, name: "E", openMidi: 40, thicknessPx: 4.5, color: "#d97706" },
];

export interface GuitarChordDef {
    name: string;
    label: string;
    // frets per string index 0..5 (0 = open, -1 = muted, 1..5 = fret)
    frets: [number, number, number, number, number, number];
    fingers: [number, number, number, number, number, number];
}

export const GUITAR_CHORDS: Record<string, GuitarChordDef> = {
    C: { name: "C", label: "C Major", frets: [0, 1, 0, 2, 3, -1], fingers: [0, 1, 0, 2, 3, 0] },
    G: { name: "G", label: "G Major", frets: [3, 0, 0, 0, 2, 3], fingers: [3, 0, 0, 0, 1, 2] },
    D: { name: "D", label: "D Major", frets: [2, 3, 2, 0, -1, -1], fingers: [2, 3, 1, 0, 0, 0] },
    Em: { name: "Em", label: "E Minor", frets: [0, 0, 0, 2, 2, 0], fingers: [0, 0, 0, 3, 2, 0] },
    Am: { name: "Am", label: "A Minor", frets: [0, 1, 2, 2, 0, -1], fingers: [0, 1, 3, 2, 0, 0] },
    A: { name: "A", label: "A Major", frets: [0, 2, 2, 2, 0, -1], fingers: [0, 3, 2, 1, 0, 0] },
    E: { name: "E", label: "E Major", frets: [0, 0, 1, 2, 2, 0], fingers: [0, 0, 1, 3, 2, 0] },
    Dm: { name: "Dm", label: "D Minor", frets: [1, 3, 2, 0, -1, -1], fingers: [1, 3, 2, 0, 0, 0] },
};

export const PIANO_CHORDS: { name: string; label: string; midis: number[] }[] = [
    { name: "C", label: "C Major", midis: [60, 64, 67] },
    { name: "Dm", label: "D Minor", midis: [62, 65, 69] },
    { name: "Em", label: "E Minor", midis: [64, 67, 71] },
    { name: "F", label: "F Major", midis: [65, 69, 72] },
    { name: "G", label: "G Major", midis: [67, 71, 74] },
    { name: "Am", label: "A Minor", midis: [69, 72, 76] },
];
