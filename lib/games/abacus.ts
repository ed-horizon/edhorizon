import type { AbacusConfig, AbacusLevel, AbacusMode } from "./types";

// Soroban rules (1 heaven bead worth 5, 4 earth beads worth 1 per rod) and the
// question generator for Abacus Master. Pure functions: no React, no DOM.

export type AbacusQuestion =
    | { mode: "read"; answer: number; options: number[] }
    | { mode: "build"; answer: number }
    | { mode: "calculate" | "flash"; answer: number; terms: number[] };

type MoveKind = "direct" | "five" | "ten" | "combo";

export interface RodMove {
    /** 0 = ones, 1 = tens, 2 = hundreds */
    place: number;
    digit: number;
    sign: 1 | -1;
    kind: MoveKind;
}

export const ABACUS_MODES: AbacusMode[] = ["read", "build", "calculate", "flash"];
const LEVELS: AbacusLevel[] = ["direct", "five", "ten", "mixed"];
const KIND_RANK: Record<MoveKind, number> = { direct: 0, five: 1, ten: 2, combo: 3 };
const PLACE_NAMES = ["Ones", "Tens", "Hundreds", "Thousands"];

export const DEFAULT_ABACUS_CONFIG: AbacusConfig = {
    modes: [...ABACUS_MODES],
    level: "direct",
    digits: 1,
    questionsPerMode: 3,
    termsPerSum: 3,
    allowSubtraction: true,
    flashSpeedMs: 1500,
    showRodValues: false,
};

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
    return typeof value === "number" && Number.isFinite(value)
        ? Math.min(max, Math.max(min, Math.round(value)))
        : fallback;
}

/** Saved configs are free-form JSON, so never trust them to be complete. */
export function normalizeAbacusConfig(raw: Partial<AbacusConfig> | null | undefined): AbacusConfig {
    const d = DEFAULT_ABACUS_CONFIG;
    const modes = ABACUS_MODES.filter((m) => Array.isArray(raw?.modes) && raw.modes.includes(m));
    return {
        modes: modes.length > 0 ? modes : [...d.modes],
        level: raw?.level && LEVELS.includes(raw.level) ? raw.level : d.level,
        digits: clampInt(raw?.digits, 1, 3, d.digits) as 1 | 2 | 3,
        questionsPerMode: clampInt(raw?.questionsPerMode, 1, 10, d.questionsPerMode),
        termsPerSum: clampInt(raw?.termsPerSum, 2, 5, d.termsPerSum),
        allowSubtraction: raw?.allowSubtraction ?? d.allowSubtraction,
        flashSpeedMs: clampInt(raw?.flashSpeedMs, 400, 4000, d.flashSpeedMs),
        showRodValues: Boolean(raw?.showRodValues),
    };
}

/** Digits by place, ones first. */
export function toRods(value: number, rodCount: number): number[] {
    return Array.from({ length: rodCount }, (_, p) => Math.floor(value / 10 ** p) % 10);
}

export function fromRods(rods: number[]): number {
    return rods.reduce((sum, digit, place) => sum + digit * 10 ** place, 0);
}

export function rodCountFor(config: AbacusConfig): number {
    return Math.max(3, config.digits + 1);
}

/** Can `digit` be added/removed on one rod just by sliding beads, with no friends? */
function isDirect(current: number, digit: number, sign: 1 | -1): boolean {
    const earth = (current % 5) + sign * (digit % 5);
    const heaven = Math.floor(current / 5) + sign * Math.floor(digit / 5);
    return earth >= 0 && earth <= 4 && heaven >= 0 && heaven <= 1;
}

/** Adds or removes one digit on one rod, updating `rods` in place. */
function moveOnRod(rods: number[], place: number, digit: number, sign: 1 | -1): MoveKind {
    const current = rods[place];
    const next = current + sign * digit;
    if (next >= 0 && next <= 9) {
        rods[place] = next;
        return isDirect(current, digit, sign) ? "direct" : "five";
    }
    // Ten friends: +d is +10 -(10-d); -d is -10 +(10-d).
    const carryKind = moveOnRod(rods, place + 1, 1, sign);
    const friendIsDirect = isDirect(current, 10 - digit, sign === 1 ? -1 : 1);
    rods[place] = next - sign * 10;
    return carryKind === "direct" && friendIsDirect ? "ten" : "combo";
}

/** The rod-by-rod moves (left to right) needed to apply `term` to `total`. */
export function movesFor(total: number, term: number): RodMove[] {
    const sign: 1 | -1 = term < 0 ? -1 : 1;
    const size = Math.abs(term);
    const rods = toRods(total, 6);
    const moves: RodMove[] = [];
    for (let place = String(size).length - 1; place >= 0; place--) {
        const digit = Math.floor(size / 10 ** place) % 10;
        if (digit > 0) moves.push({ place, digit, sign, kind: moveOnRod(rods, place, digit, sign) });
    }
    return moves;
}

export function termRank(total: number, term: number): number {
    return Math.max(0, ...movesFor(total, term).map((m) => KIND_RANK[m.kind]));
}

export function formatTerm(term: number, isFirst = false): string {
    if (term < 0) return `−${Math.abs(term)}`;
    return isFirst ? String(term) : `+${term}`;
}

/** Child-friendly coaching for the next step of a sum. */
export function hintFor(total: number, term: number): string {
    return movesFor(total, term)
        .map(({ place, digit, sign, kind }) => {
            const add = sign === 1;
            const op = add ? "+" : "−";
            const opposite = add ? "−" : "+";
            const label = `${PLACE_NAMES[place]} rod: ${op}${digit}`;
            if (kind === "five") return `${label} is ${op}5 ${opposite}${5 - digit}`;
            if (kind === "ten" || kind === "combo") {
                return `${label} is ${op}10 ${opposite}${10 - digit}`;
            }
            return `${label}, just slide the beads`;
        })
        .join("  •  ");
}

function randInt(min: number, max: number): number {
    return min + Math.floor(Math.random() * (max - min + 1));
}

function pick<T>(list: T[]): T {
    return list[randInt(0, list.length - 1)];
}

function shuffle<T>(list: T[]): T[] {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
        const j = randInt(0, i);
        [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
}

/**
 * Builds a sum whose every step is allowed at the chosen level and which uses
 * that level's technique at least once.
 */
export function generateTerms(config: AbacusConfig): number[] {
    const maxRank = LEVELS.indexOf(config.level);
    const maxTerm = 10 ** config.digits - 1;
    const minTerm = 10 ** (config.digits - 1);
    // Only ten friends may carry onto an extra rod.
    const maxTotal = maxRank >= 2 ? 10 ** (config.digits + 1) - 1 : maxTerm;

    let best: number[] = [];
    let bestRank = -1;
    for (let attempt = 0; attempt < 200; attempt++) {
        // Some settings leave little room (five additions on one rod), so each
        // retry leans further towards small numbers until a full sum fits.
        const spread = 1 - attempt / 200;
        const terms = [randInt(minTerm, minTerm + Math.floor((maxTerm - minTerm) * spread))];
        let total = terms[0];
        let reached = 0;
        while (terms.length < config.termsPerSum) {
            const allowed: { term: number; rank: number }[] = [];
            for (let size = minTerm; size <= maxTerm; size++) {
                for (const term of config.allowSubtraction ? [size, -size] : [size]) {
                    const next = total + term;
                    if (next < 1 || next > maxTotal) continue;
                    const rank = termRank(total, term);
                    if (rank <= maxRank) allowed.push({ term, rank });
                }
            }
            if (allowed.length === 0) break;
            const onLevel = allowed.filter((c) => c.rank === maxRank);
            const pool = reached < maxRank && onLevel.length > 0 ? onLevel : allowed;
            const chosen = pick(pool.slice(0, Math.ceil(pool.length * spread)));
            terms.push(chosen.term);
            total += chosen.term;
            reached = Math.max(reached, chosen.rank);
        }
        if (terms.length === config.termsPerSum && reached === maxRank) return terms;
        if (terms.length > best.length || (terms.length === best.length && reached > bestRank)) {
            best = terms;
            bestRank = reached;
        }
    }
    return best;
}

/** Wrong answers a child could really arrive at by misreading beads. */
export function readOptions(answer: number, digits: number): number[] {
    const max = 10 ** digits - 1;
    const near = new Set<number>();
    for (let place = 0; place < digits; place++) {
        for (const delta of [5, 1]) {
            near.add(answer + delta * 10 ** place);
            near.add(answer - delta * 10 ** place);
        }
    }
    near.add(fromRods(toRods(answer, digits).reverse()));
    const wrong = shuffle([...near].filter((n) => n >= 0 && n <= max && n !== answer)).slice(0, 3);
    while (wrong.length < 3) {
        const n = randInt(0, max);
        if (n !== answer && !wrong.includes(n)) wrong.push(n);
    }
    return shuffle([answer, ...wrong]);
}

export function generateQuestions(config: AbacusConfig, modes: AbacusMode[]): AbacusQuestion[] {
    const min = 10 ** (config.digits - 1);
    const max = 10 ** config.digits - 1;
    return modes.flatMap((mode) => {
        const seen = new Set<string>();
        return Array.from({ length: config.questionsPerMode }, (): AbacusQuestion => {
            let question: AbacusQuestion;
            let key: string;
            let tries = 0;
            do {
                if (mode === "calculate" || mode === "flash") {
                    const terms = generateTerms(config);
                    question = { mode, terms, answer: terms.reduce((a, b) => a + b, 0) };
                    key = terms.join(",");
                } else {
                    const answer = randInt(min, max);
                    question =
                        mode === "read"
                            ? { mode, answer, options: readOptions(answer, config.digits) }
                            : { mode, answer };
                    key = String(answer);
                }
            } while (seen.has(key) && ++tries < 20);
            seen.add(key);
            return question;
        });
    });
}
