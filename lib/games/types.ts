export type GameType =
    | "balloon_pop"
    | "monster_sort"
    | "word_train"
    | "memory_match"
    | "frog_hopper"
    | "math_balance"
    | "match_following"
    | "abacus_master"
    | "guitar_studio"
    | "piano_studio";

export interface BalloonPopRound {
    id: string;
    prompt: string;
    speakText?: string;
    correct: string[];
    distractors: string[];
}

export interface BalloonPopConfig {
    rounds: BalloonPopRound[];
    theme?: "sky" | "sunset" | "meadow";
}

export interface MonsterCategory {
    id: string;
    label: string;
    color: "mint" | "coral" | "sky" | "amber";
}

export interface MonsterSortItem {
    id: string;
    label: string;
    emoji?: string;
    categoryId: string;
}

export interface MonsterSortConfig {
    categories: MonsterCategory[];
    items: MonsterSortItem[];
}

export interface WordTrainRound {
    id: string;
    prompt: string;
    hint?: string;
    emoji?: string;
    speakText?: string;
    mode: "letters" | "words";
    answerParts: string[];
    distractorParts?: string[];
}

export interface WordTrainConfig {
    rounds: WordTrainRound[];
}

export interface MemoryPair {
    id: string;
    left: string;
    leftEmoji?: string;
    right: string;
    rightEmoji?: string;
}

export interface MemoryMatchConfig {
    pairs: MemoryPair[];
}

export interface FrogHopperQuestion {
    id: string;
    prompt: string;
    emoji?: string;
    speakText?: string;
    options: string[];
    correctIndex: number;
}

export interface FrogHopperConfig {
    questions: FrogHopperQuestion[];
}

export interface MathBalanceBlock {
    label: string;
    value: number;
}

export interface MathBalanceRound {
    id: string;
    prompt: string;
    leftBlocks: MathBalanceBlock[];
    rightFixedBlocks: MathBalanceBlock[];
    choices: MathBalanceBlock[];
    showDots?: boolean;
}

export interface MathBalanceConfig {
    theme?: "classic" | "seesaw" | "rocket";
    rounds: MathBalanceRound[];
}

export interface MatchFollowingPair {
    id: string;
    left: string;
    leftEmoji?: string;
    right: string;
    rightEmoji?: string;
}

export interface MatchFollowingConfig {
    prompt?: string;
    pairs: MatchFollowingPair[];
}

export type AbacusMode = "read" | "build" | "calculate" | "flash";
export type AbacusLevel = "direct" | "five" | "ten" | "mixed";

export interface AbacusConfig {
    modes: AbacusMode[];
    level: AbacusLevel;
    digits: 1 | 2 | 3;
    questionsPerMode: number;
    termsPerSum: number;
    allowSubtraction: boolean;
    flashSpeedMs: number;
    /** Beginner help: show each rod's digit under the abacus. */
    showRodValues: boolean;
}

export interface GuitarStep {
    id: string;
    label: string;
    stringIndex: number; // 0 (high e) to 5 (low E)
    fret: number; // 0..5
}

export interface GuitarStudioConfig {
    defaultMode?: "teach" | "follow" | "ear";
    chords: string[];
    sequence: GuitarStep[];
}

export interface PianoStep {
    id: string;
    midi: number; // 60 (C4) .. 84 (C6)
    lyric?: string;
}

export interface PianoStudioConfig {
    defaultMode?: "teach" | "follow" | "ear";
    labelStyle?: "letters" | "solfege" | "sargam";
    songTitle: string;
    sequence: PianoStep[];
}

export type GameConfig =
    | BalloonPopConfig
    | MonsterSortConfig
    | WordTrainConfig
    | MemoryMatchConfig
    | FrogHopperConfig
    | MathBalanceConfig
    | MatchFollowingConfig
    | AbacusConfig
    | GuitarStudioConfig
    | PianoStudioConfig;

export interface LearningGame {
    id: string;
    game_type: GameType;
    title: string;
    description: string;
    subject: string;
    grade_level: string;
    created_by: string | null;
    created_by_name?: string | null;
    config: GameConfig;
    is_shared_template: boolean;
    created_at: string;
    updated_at: string;
}

export interface GameAssignment {
    id: string;
    game_id: string;
    student_id: string;
    teacher_id: string | null;
    is_enabled: boolean;
    assigned_at: string;
}

export interface GameSession {
    id: string;
    game_id: string;
    student_id: string;
    mode: "student" | "live";
    score: number;
    total: number;
    stars: number;
    duration_seconds: number;
    completed_at: string;
}

export interface GameFeatureAccessRow {
    user_id: string;
    role_scope: "teacher" | "student";
    enabled: boolean;
    allowed_game_types?: GameType[] | null;
    granted_by: string | null;
    updated_at: string;
}

export interface AccessUserSummary {
    id: string;
    full_name: string;
    email: string;
    role: string;
    enabled: boolean;
    allowed_game_types?: GameType[] | null;
    assigned_game_count?: number;
}

export interface GameTypeMeta {
    type: GameType;
    name: string;
    shortName: string;
    tagline: string;
    bestFor: string;
    emoji: string;
    gradient: string;
    badgeBg: string;
    accentColor: string;
}

export const GAME_TYPE_META: Record<GameType, GameTypeMeta> = {
    balloon_pop: {
        type: "balloon_pop",
        name: "Balloon Pop",
        shortName: "Balloon Pop",
        tagline: "Pop the floating balloons that match the prompt!",
        bestFor: "Sight words, vowels, math facts & quick recognition",
        emoji: "🎈",
        gradient: "from-sky-400 via-cyan-400 to-blue-500",
        badgeBg: "bg-sky-100 text-sky-800 border-sky-200",
        accentColor: "#0ea5e9",
    },
    monster_sort: {
        type: "monster_sort",
        name: "Hungry Monster Sort",
        shortName: "Monster Sort",
        tagline: "Feed each friendly monster the right words or items!",
        bestFor: "Grammar groups, odd/even, science & categorization",
        emoji: "👾",
        gradient: "from-emerald-400 via-teal-400 to-green-500",
        badgeBg: "bg-emerald-100 text-emerald-800 border-emerald-200",
        accentColor: "#10b981",
    },
    word_train: {
        type: "word_train",
        name: "Word & Sentence Train",
        shortName: "Word Train",
        tagline: "Load the train cars in the right order to roll forward!",
        bestFor: "Spelling, phonics blends, sentences & sequencing",
        emoji: "🚂",
        gradient: "from-amber-400 via-orange-400 to-rose-500",
        badgeBg: "bg-amber-100 text-amber-900 border-amber-200",
        accentColor: "#f59e0b",
    },
    memory_match: {
        type: "memory_match",
        name: "Flip & Match Memory",
        shortName: "Memory Match",
        tagline: "Flip numbered cards to match pairs together!",
        bestFor: "Word-picture pairs, opposites, math pairs & languages",
        emoji: "🃏",
        gradient: "from-violet-400 via-purple-500 to-fuchsia-500",
        badgeBg: "bg-violet-100 text-violet-800 border-violet-200",
        accentColor: "#8b5cf6",
    },
    frog_hopper: {
        type: "frog_hopper",
        name: "Frog Hopper Treasure",
        shortName: "Frog Hopper",
        tagline: "Hop across lily pads by answering questions to reach treasure!",
        bestFor: "Mental math, phonics quizzes & 5-minute revision",
        emoji: "🐸",
        gradient: "from-lime-400 via-emerald-500 to-teal-600",
        badgeBg: "bg-lime-100 text-lime-900 border-lime-200",
        accentColor: "#22c55e",
    },
    math_balance: {
        type: "math_balance",
        name: "Math Balance Lab",
        shortName: "Math Balance",
        tagline: "Drop glowing blocks onto the scale to make both sides equal!",
        bestFor: "Number bonds, arithmetic, fractions, money, units & algebra",
        emoji: "⚖️",
        gradient: "from-sky-400 via-indigo-400 to-rose-400",
        badgeBg: "bg-sky-100 text-sky-900 border-sky-200",
        accentColor: "#f27449",
    },
    match_following: {
        type: "match_following",
        name: "Spark Match",
        shortName: "Match Pairs",
        tagline: "Connect matching items across columns with glowing ribbons!",
        bestFor: "All subjects: science, vocabulary, math formulas & languages",
        emoji: "🔗",
        gradient: "from-fuchsia-400 via-rose-400 to-amber-400",
        badgeBg: "bg-rose-100 text-rose-900 border-rose-200",
        accentColor: "#ec4899",
    },
    abacus_master: {
        type: "abacus_master",
        name: "Abacus Master",
        shortName: "Abacus",
        tagline: "Slide the beads, solve the sum, then try it in your head!",
        bestFor: "Bead reading, 5-friends, 10-friends & mental flash sums",
        emoji: "🧮",
        gradient: "from-amber-300 via-orange-400 to-red-400",
        badgeBg: "bg-orange-100 text-orange-900 border-orange-200",
        accentColor: "#ea580c",
    },
    guitar_studio: {
        type: "guitar_studio",
        name: "Acoustic Guitar Studio",
        shortName: "Guitar",
        tagline: "Pluck real acoustic strings, master chords, and follow glowing frets!",
        bestFor: "Guitar strings, finger positions, beginner chords & ear training",
        emoji: "🎸",
        gradient: "from-amber-500 via-orange-500 to-rose-600",
        badgeBg: "bg-amber-100 text-amber-900 border-amber-200",
        accentColor: "#d97706",
    },
    piano_studio: {
        type: "piano_studio",
        name: "Grand Piano Studio",
        shortName: "Piano",
        tagline: "Play instant-response grand piano keys, melodies, chords & ear drills!",
        bestFor: "Piano melodies, C-D-E / Do-Re-Mi / Sa-Re-Ga scales & singing pitch",
        emoji: "🎹",
        gradient: "from-indigo-500 via-violet-500 to-fuchsia-500",
        badgeBg: "bg-indigo-100 text-indigo-900 border-indigo-200",
        accentColor: "#6366f1",
    },
};

export const GAME_TYPES_LIST: GameTypeMeta[] = Object.values(GAME_TYPE_META);

export const ALL_GAME_TYPES: GameType[] = GAME_TYPES_LIST.map((m) => m.type);

export interface GameCategory {
    id: string;
    label: string;
    subtitle: string;
    emoji: string;
    gameTypes: GameType[];
}

export const GAME_CATEGORIES: GameCategory[] = [
    {
        id: "languages",
        label: "Languages & English",
        subtitle: "Phonics, grammar, spelling & vocabulary",
        emoji: "📚",
        gameTypes: ["balloon_pop", "monster_sort", "word_train", "memory_match"],
    },
    {
        id: "mathematics",
        label: "Mathematics & Logic",
        subtitle: "Arithmetic, abacus, fractions & number sense",
        emoji: "🔢",
        gameTypes: ["math_balance", "abacus_master"],
    },
    {
        id: "general",
        label: "General & Multi-Subject",
        subtitle: "Quizzes, GK, science & matching across any subject",
        emoji: "🌍",
        gameTypes: ["frog_hopper", "match_following"],
    },
    {
        id: "music",
        label: "Arts & Music",
        subtitle: "Instruments, chords, scales & ear training",
        emoji: "🎵",
        gameTypes: ["guitar_studio", "piano_studio"],
    },
];
