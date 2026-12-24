"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
    ArrowLeft,
    ArrowUpRight,
    Copy,
    Gamepad2,
    LayoutGrid,
    MonitorPlay,
    Pencil,
    Play,
    Plus,
    Search,
    ShieldCheck,
    Sparkles,
    Star,
    Trash2,
    Trophy,
    Users,
} from "lucide-react";
import { toast } from "sonner";
import {
    GAME_TYPE_META,
    GAME_TYPES_LIST,
    type AccessUserSummary,
    type GameAssignment,
    type GameSession,
    type GameType,
    type LearningGame,
} from "@/lib/games/types";
import {
    isDefaultTemplateGame,
    partitionLibraryGames,
} from "@/lib/games/templates";
import { ROLE_REDIRECTS } from "@/lib/constants";
import { GameBuilderModal } from "./GameBuilderModal";
import { AssignStudentsModal } from "./AssignStudentsModal";
import { AccessPermissionsPanel } from "./AccessPermissionsPanel";
import { GamePlayerStage } from "./GamePlayerStage";

interface GamesHubClientProps {
    viewer: {
        id: string;
        fullName: string;
        role: string;
        isAdmin: boolean;
        isTeacher: boolean;
        isStudent: boolean;
    };
    initialGames: LearningGame[];
    initialAssignments: GameAssignment[];
    initialSessions: GameSession[];
    initialTeachers: AccessUserSummary[];
    initialStudents: AccessUserSummary[];
    demoMode: boolean;
}

const ART_CLASS: Record<GameType, string> = {
    balloon_pop: "game-art-balloon_pop",
    monster_sort: "game-art-monster_sort",
    word_train: "game-art-word_train",
    memory_match: "game-art-memory_match",
    frog_hopper: "game-art-frog_hopper",
    math_balance: "game-art-math_balance",
    match_following: "game-art-match_following",
    abacus_master: "game-art-abacus_master",
};

export function GamesHubClient({
    viewer,
    initialGames,
    initialAssignments,
    initialSessions,
    initialTeachers,
    initialStudents,
    demoMode,
}: GamesHubClientProps) {
    const canManage = viewer.isAdmin || viewer.isTeacher;
    const firstName = viewer.fullName.split(" ")[0] || viewer.fullName;
    const homeHref =
        ROLE_REDIRECTS[viewer.role as keyof typeof ROLE_REDIRECTS] || "/";

    const [games, setGames] = useState<LearningGame[]>(initialGames);
    const [assignments, setAssignments] = useState<GameAssignment[]>(initialAssignments);
    const [sessions, setSessions] = useState<GameSession[]>(initialSessions);
    const [teachers, setTeachers] = useState<AccessUserSummary[]>(initialTeachers);
    const [students, setStudents] = useState<AccessUserSummary[]>(initialStudents);

    const [activeTab, setActiveTab] = useState<"library" | "permissions" | "arcade">(
        canManage ? "library" : "arcade"
    );
    const [filterType, setFilterType] = useState<GameType | "all">("all");
    const [searchQuery, setSearchQuery] = useState("");
    const [builderOpen, setBuilderOpen] = useState(false);
    const [editingGame, setEditingGame] = useState<LearningGame | null>(null);
    const [assigningGame, setAssigningGame] = useState<LearningGame | null>(null);
    const [inlinePlay, setInlinePlay] = useState<{
        game: LearningGame;
        liveMode: boolean;
    } | null>(null);

    const refreshAll = async () => {
        try {
            const [gamesRes, accessRes] = await Promise.all([
                fetch("/api/games", { cache: "no-store" }),
                canManage ? fetch("/api/games/access", { cache: "no-store" }) : Promise.resolve(null),
            ]);
            if (gamesRes.ok) {
                const data = await gamesRes.json();
                setGames(data.games ?? []);
                setAssignments(data.assignments ?? []);
                setSessions(data.sessions ?? []);
            }
            if (accessRes && accessRes.ok) {
                const dir = await accessRes.json();
                setTeachers(dir.teachers ?? []);
                setStudents(dir.students ?? []);
            }
        } catch {
            // Silent
        }
    };

    const handleDeleteGame = async (game: LearningGame) => {
        if (isDefaultTemplateGame(game)) {
            toast.error("Default game templates cannot be deleted");
            return;
        }
        if (!confirm(`Delete "${game.title}"?`)) return;
        try {
            const res = await fetch(`/api/games/${game.id}`, { method: "DELETE" });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                throw new Error(err.error || "Failed to delete");
            }
            toast.success("Game deleted");
            await refreshAll();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Could not delete game");
        }
    };

    const filteredGames = games.filter((g) => {
        const matchesType = filterType === "all" || g.game_type === filterType;
        const q = searchQuery.trim().toLowerCase();
        const matchesQuery =
            !q ||
            g.title.toLowerCase().includes(q) ||
            g.subject.toLowerCase().includes(q) ||
            g.grade_level.toLowerCase().includes(q) ||
            GAME_TYPE_META[g.game_type].name.toLowerCase().includes(q);
        return matchesType && matchesQuery;
    });

    const { defaultTemplates: allDefaultTemplates, myCreatedGames: allMyCreatedGames } =
        partitionLibraryGames(games, viewer);
    const {
        defaultTemplates: filteredDefaultTemplates,
        myCreatedGames: filteredMyCreatedGames,
    } = partitionLibraryGames(filteredGames, viewer);

    const totalStars = sessions.reduce((sum, s) => sum + (s.stars ?? 0), 0);
    const enabledTeachersCount = teachers.filter((t) => t.enabled).length;

    const bestStarsForGame = (gameId: string) =>
        sessions
            .filter((s) => s.game_id === gameId)
            .reduce((max, s) => Math.max(max, s.stars), 0);

    const assignedCountForGame = (gameId: string) =>
        assignments.filter((a) => a.game_id === gameId && a.is_enabled).length;

    if (inlinePlay) {
        return (
            <GamePlayerStage
                game={inlinePlay.game}
                initialLiveMode={inlinePlay.liveMode}
                canToggleLiveMode={canManage}
                onCloseInline={() => {
                    setInlinePlay(null);
                    refreshAll();
                }}
            />
        );
    }

    const showStudentView = !canManage || activeTab === "arcade";

    return (
        <div className="flex flex-col lg:flex-row gap-6 items-start">
            {/* LEFT FLOATING GLASS RAIL — Strictly view navigation */}
            <aside className="w-full lg:w-[244px] shrink-0 flex flex-col gap-4 lg:sticky lg:top-6">
                <div className="rounded-[2rem] games-glass p-5 space-y-6">
                    <div className="flex items-center justify-between px-1">
                        <div className="flex items-center gap-3">
                            <div className="h-9 w-9 rounded-full games-orb shrink-0" />
                            <div>
                                <span className="block text-[17px] font-bold tracking-tight text-zinc-900 leading-none">
                                    PlayLab
                                </span>
                                <span className="text-[11px] font-medium text-zinc-500">
                                    by EdHorizon
                                </span>
                            </div>
                        </div>
                        {demoMode && (
                            <span className="rounded-full bg-white/80 border border-white px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#e2653b]">
                                Demo
                            </span>
                        )}
                    </div>

                    <div className="space-y-1.5">
                        <p className="px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-400">
                            Views
                        </p>

                        {canManage ? (
                            <>
                                <button
                                    type="button"
                                    onClick={() => setActiveTab("library")}
                                    className={`w-full flex items-center gap-3 rounded-full px-4 py-2.5 text-sm font-semibold transition cursor-pointer ${
                                        activeTab === "library"
                                            ? "bg-white text-zinc-900 shadow-[0_6px_20px_-6px_rgba(0,0,0,0.08)]"
                                            : "text-zinc-600 hover:bg-white/45 hover:text-zinc-900"
                                    }`}
                                >
                                    <LayoutGrid
                                        className={`h-4 w-4 ${
                                            activeTab === "library"
                                                ? "text-[#f27449]"
                                                : "text-zinc-500"
                                        }`}
                                    />
                                    Game Studio
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setActiveTab("arcade")}
                                    className={`w-full flex items-center gap-3 rounded-full px-4 py-2.5 text-sm font-semibold transition cursor-pointer ${
                                        activeTab === "arcade"
                                            ? "bg-white text-zinc-900 shadow-[0_6px_20px_-6px_rgba(0,0,0,0.08)]"
                                            : "text-zinc-600 hover:bg-white/45 hover:text-zinc-900"
                                    }`}
                                >
                                    <Sparkles
                                        className={`h-4 w-4 ${
                                            activeTab === "arcade"
                                                ? "text-[#f27449]"
                                                : "text-zinc-500"
                                        }`}
                                    />
                                    Kid Arcade
                                </button>
                            </>
                        ) : (
                            <button
                                type="button"
                                onClick={() => setActiveTab("arcade")}
                                className="w-full flex items-center gap-3 rounded-full bg-white px-4 py-2.5 text-sm font-semibold text-zinc-900 shadow-[0_6px_20px_-6px_rgba(0,0,0,0.08)] cursor-pointer"
                            >
                                <LayoutGrid className="h-4 w-4 text-[#f27449]" />
                                My Games
                            </button>
                        )}
                    </div>
                </div>

                <div className="rounded-[2rem] games-glass p-5 space-y-1.5">
                    <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-400">
                        Manage
                    </p>

                    {viewer.isAdmin && (
                        <button
                            type="button"
                            onClick={() => setActiveTab("permissions")}
                            className={`w-full flex items-center justify-between rounded-full px-4 py-2.5 text-sm font-semibold transition cursor-pointer ${
                                activeTab === "permissions"
                                    ? "bg-white text-zinc-900 shadow-[0_6px_20px_-6px_rgba(0,0,0,0.08)]"
                                    : "text-zinc-600 hover:bg-white/45 hover:text-zinc-900"
                            }`}
                        >
                            <span className="flex items-center gap-3">
                                <ShieldCheck
                                    className={`h-4 w-4 ${
                                        activeTab === "permissions"
                                            ? "text-[#f27449]"
                                            : "text-zinc-500"
                                    }`}
                                />
                                Teacher Access
                            </span>
                            <span className="rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-bold text-zinc-600">
                                {enabledTeachersCount}
                            </span>
                        </button>
                    )}

                    <Link
                        href={homeHref}
                        className="w-full flex items-center gap-3 rounded-full px-4 py-2.5 text-sm font-medium text-zinc-600 hover:bg-white/45 hover:text-zinc-900 transition"
                    >
                        <ArrowLeft className="h-4 w-4 text-zinc-500" />
                        Back to Home
                    </Link>
                </div>
            </aside>

            {/* MAIN BENTO WORKSPACE */}
            <div className="flex-1 min-w-0 space-y-6 w-full">
                {viewer.isAdmin && activeTab === "permissions" ? (
                    <AccessPermissionsPanel
                        teachers={teachers}
                        onRefresh={refreshAll}
                    />
                ) : (
                    <>
                        {/* COMPACT, ZERO-REPETITION HERO ROW */}
                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                            {/* Greeting Orb Card */}
                            <div className="lg:col-span-8 rounded-[2rem] games-glass games-dot-grid p-6 sm:p-7 flex flex-col sm:flex-row items-center gap-6">
                                <div className="h-16 w-16 shrink-0 rounded-full games-orb" />
                                <div className="flex-1 text-center sm:text-left space-y-3">
                                    <div>
                                        <h1 className="text-2xl sm:text-[26px] font-normal tracking-tight text-zinc-800 leading-snug">
                                            {showStudentView ? (
                                                <>
                                                    Ready to play,{" "}
                                                    <strong className="font-bold text-zinc-950">
                                                        {firstName}
                                                    </strong>
                                                    ?
                                                </>
                                            ) : (
                                                <>
                                                    Welcome back,{" "}
                                                    <strong className="font-bold text-zinc-950">
                                                        {firstName}
                                                    </strong>
                                                </>
                                            )}
                                        </h1>
                                        <p className="mt-1 text-xs sm:text-sm font-medium text-zinc-500">
                                            {showStudentView
                                                ? "Pick any game below to start playing and earn stars."
                                                : "Open a game in Live Teach, customize a New Version, or create a fresh one."}
                                        </p>
                                    </div>

                                    {!showStudentView && (
                                        <div>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setEditingGame(null);
                                                    setBuilderOpen(true);
                                                }}
                                                className="inline-flex items-center gap-2 rounded-full bg-zinc-900 px-5 py-2.5 text-xs font-semibold text-white shadow-md hover:bg-zinc-800 active:scale-95 transition cursor-pointer"
                                            >
                                                <Plus className="h-4 w-4 text-[#f7a38e]" />
                                                Create New Game
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Single Summary Stats Card */}
                            <div className="lg:col-span-4 rounded-[2rem] games-glass-strong p-6 flex flex-col justify-between gap-4">
                                <div className="flex items-center justify-between">
                                    <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-400">
                                        {showStudentView ? "Your Progress" : "Studio Overview"}
                                    </span>
                                    <div className="flex h-7 w-7 items-center justify-center rounded-full bg-zinc-900 text-[11px] font-bold text-white">
                                        {firstName.charAt(0).toUpperCase()}
                                    </div>
                                </div>

                                {showStudentView ? (
                                    <div className="grid grid-cols-2 gap-3">
                                        <div className="rounded-2xl bg-white/80 p-3.5 border border-white">
                                            <Star className="h-4 w-4 fill-amber-400 text-amber-400 mb-1" />
                                            <p className="text-xl font-bold text-zinc-900 leading-none">
                                                {totalStars}
                                            </p>
                                            <p className="mt-1 text-[11px] font-medium text-zinc-500">
                                                Stars Earned
                                            </p>
                                        </div>
                                        <div className="rounded-2xl bg-white/80 p-3.5 border border-white">
                                            <Trophy className="h-4 w-4 text-[#f27449] mb-1" />
                                            <p className="text-xl font-bold text-zinc-900 leading-none">
                                                {sessions.length}
                                            </p>
                                            <p className="mt-1 text-[11px] font-medium text-zinc-500">
                                                Games Played
                                            </p>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-2 gap-3">
                                        <div className="rounded-2xl bg-white/80 p-3.5 border border-white">
                                            <Gamepad2 className="h-4 w-4 text-[#f27449] mb-1" />
                                            <p className="text-xl font-bold text-zinc-900 leading-none">
                                                {games.length}
                                            </p>
                                            <p className="mt-1 text-[11px] font-medium text-zinc-500">
                                                Games Ready
                                            </p>
                                        </div>
                                        <div className="rounded-2xl bg-white/80 p-3.5 border border-white">
                                            <Users className="h-4 w-4 text-emerald-600 mb-1" />
                                            <p className="text-xl font-bold text-zinc-900 leading-none">
                                                {viewer.isAdmin ? enabledTeachersCount : students.length}
                                            </p>
                                            <p className="mt-1 text-[11px] font-medium text-zinc-500">
                                                {viewer.isAdmin ? "Teachers Enabled" : "My Students"}
                                            </p>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* SINGLE FILTER + SEARCH BAR */}
                        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                            <div className="flex flex-wrap items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => setFilterType("all")}
                                    className={`rounded-full px-4 py-2 text-xs font-semibold transition cursor-pointer ${
                                        filterType === "all"
                                            ? "bg-white text-zinc-900 shadow-[0_4px_16px_-4px_rgba(0,0,0,0.08)]"
                                            : "games-glass text-zinc-600 hover:bg-white/70"
                                    }`}
                                >
                                    All ({games.length})
                                </button>
                                {GAME_TYPES_LIST.map((item) => (
                                    <button
                                        key={item.type}
                                        type="button"
                                        onClick={() => setFilterType(item.type)}
                                        className={`rounded-full px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
                                            filterType === item.type
                                                ? "bg-white text-zinc-900 shadow-[0_4px_16px_-4px_rgba(0,0,0,0.08)]"
                                                : "games-glass text-zinc-600 hover:bg-white/70"
                                        }`}
                                    >
                                        {item.shortName}
                                    </button>
                                ))}
                            </div>

                            <div className="relative w-full md:w-60">
                                <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-400" />
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder="Search games..."
                                    className="w-full rounded-full games-glass pl-9 pr-4 py-2 text-xs font-medium text-zinc-800 placeholder:text-zinc-400 focus:bg-white/85 focus:outline-none transition"
                                />
                            </div>
                        </div>

                        {/* GAME LIBRARY: Student Arcade (single grid) vs Teacher Studio (2 separate sections) */}
                        {showStudentView ? (
                            filteredGames.length === 0 ? (
                                <div className="rounded-[2rem] games-glass p-12 text-center">
                                    <div className="mx-auto mb-4 h-12 w-12 rounded-full games-orb opacity-85" />
                                    <h3 className="text-lg font-bold text-zinc-900">
                                        No games found
                                    </h3>
                                    <p className="mt-1 text-xs font-medium text-zinc-500">
                                        Your teacher will share games here soon.
                                    </p>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                                    {filteredGames.map((game) => {
                                        const meta = GAME_TYPE_META[game.game_type];
                                        const bestStars = bestStarsForGame(game.id);

                                        return (
                                            <motion.div
                                                key={game.id}
                                                layout
                                                whileHover={{ y: -4 }}
                                                className="flex flex-col rounded-[2rem] games-glass-strong p-2.5 transition"
                                            >
                                                <div
                                                    onClick={() =>
                                                        setInlinePlay({
                                                            game,
                                                            liveMode: false,
                                                        })
                                                    }
                                                    className={`relative h-36 w-full overflow-hidden rounded-[1.5rem] ${ART_CLASS[game.game_type]} p-4 flex flex-col justify-between cursor-pointer group`}
                                                >
                                                    <div className="flex items-center justify-between">
                                                        <span className="rounded-full bg-white/80 backdrop-blur-md px-3 py-1 text-[11px] font-semibold text-zinc-700">
                                                            {meta.shortName}
                                                        </span>
                                                        <div className="flex items-center gap-0.5 rounded-full bg-white/85 px-2.5 py-1 shadow-xs">
                                                            {[1, 2, 3].map((s) => (
                                                                <Star
                                                                    key={s}
                                                                    className={`h-3.5 w-3.5 ${
                                                                        s <= bestStars
                                                                            ? "fill-amber-400 text-amber-400"
                                                                            : "fill-zinc-200 text-zinc-300"
                                                                    }`}
                                                                />
                                                            ))}
                                                        </div>
                                                    </div>

                                                    <div className="flex items-end justify-between gap-2">
                                                        <h3 className="text-lg font-bold tracking-tight text-zinc-900 leading-tight line-clamp-2">
                                                            {game.title}
                                                        </h3>
                                                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/90 text-[#f27449] shadow-sm group-hover:scale-110 transition">
                                                            <ArrowUpRight className="h-4 w-4" />
                                                        </span>
                                                    </div>
                                                </div>

                                                <div className="flex flex-1 flex-col px-2.5 pt-3.5 pb-1.5 space-y-3.5">
                                                    <div className="flex items-center justify-between text-[11px] font-semibold text-zinc-500">
                                                        <span>
                                                            {game.subject} · {game.grade_level}
                                                        </span>
                                                    </div>

                                                    <Link
                                                        href={`/games/play/${game.id}`}
                                                        className="mt-auto inline-flex w-full items-center justify-center gap-2 rounded-full bg-zinc-900 px-5 py-3 text-xs font-bold text-white shadow-sm hover:bg-zinc-800 active:scale-95 transition"
                                                    >
                                                        <Play className="h-3.5 w-3.5 fill-current text-[#f7a38e]" />
                                                        Play Now
                                                    </Link>
                                                </div>
                                            </motion.div>
                                        );
                                    })}
                                </div>
                            )
                        ) : (
                            <div className="space-y-8">
                                {/* SECTION 1: DEFAULT GAME TEMPLATES (always available & protected) */}
                                <section className="space-y-4">
                                    <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                                        <div>
                                            <div className="flex items-center gap-2.5">
                                                <h2 className="text-lg font-bold tracking-tight text-zinc-900">
                                                    Default Game Templates
                                                </h2>
                                                <span className="rounded-full bg-white/85 border border-white px-2.5 py-0.5 text-[11px] font-bold text-zinc-700">
                                                    {filteredDefaultTemplates.length}
                                                    {filterType !== "all" || searchQuery.trim()
                                                        ? ` / ${allDefaultTemplates.length}`
                                                        : ""}
                                                </span>
                                            </div>
                                            <p className="text-xs font-medium text-zinc-500 mt-0.5">
                                                Built-in templates permanently available to every teacher. Play directly or customize your own copy without modifying the original.
                                            </p>
                                        </div>
                                    </div>

                                    {filteredDefaultTemplates.length === 0 ? (
                                        <div className="rounded-[2rem] games-glass p-8 text-center">
                                            <p className="text-xs font-medium text-zinc-500">
                                                No default templates match this filter.
                                            </p>
                                        </div>
                                    ) : (
                                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                                            {filteredDefaultTemplates.map((game) => {
                                                const meta = GAME_TYPE_META[game.game_type];
                                                const assignedCount = assignedCountForGame(game.id);

                                                return (
                                                    <motion.div
                                                        key={game.id}
                                                        layout
                                                        whileHover={{ y: -4 }}
                                                        className="flex flex-col rounded-[2rem] games-glass-strong p-2.5 transition"
                                                    >
                                                        <div
                                                            onClick={() =>
                                                                setInlinePlay({
                                                                    game,
                                                                    liveMode: true,
                                                                })
                                                            }
                                                            className={`relative h-36 w-full overflow-hidden rounded-[1.5rem] ${ART_CLASS[game.game_type]} p-4 flex flex-col justify-between cursor-pointer group`}
                                                        >
                                                            <div className="flex items-center justify-between">
                                                                <span className="rounded-full bg-white/80 backdrop-blur-md px-3 py-1 text-[11px] font-semibold text-zinc-700">
                                                                    {meta.shortName}
                                                                </span>
                                                                <span className="text-2xl drop-shadow-xs">
                                                                    {meta.emoji}
                                                                </span>
                                                            </div>

                                                            <div className="flex items-end justify-between gap-2">
                                                                <h3 className="text-lg font-bold tracking-tight text-zinc-900 leading-tight line-clamp-2">
                                                                    {game.title}
                                                                </h3>
                                                                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/90 text-[#f27449] shadow-sm group-hover:scale-110 transition">
                                                                    <ArrowUpRight className="h-4 w-4" />
                                                                </span>
                                                            </div>
                                                        </div>

                                                        <div className="flex flex-1 flex-col px-2.5 pt-3.5 pb-1.5 space-y-3.5">
                                                            <div className="flex items-center justify-between text-[11px] font-semibold text-zinc-500">
                                                                <span>
                                                                    {game.subject} · {game.grade_level}
                                                                </span>
                                                                {assignedCount > 0 && (
                                                                    <span className="rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-emerald-700">
                                                                        {assignedCount} kid
                                                                        {assignedCount > 1 ? "s" : ""}
                                                                    </span>
                                                                )}
                                                            </div>

                                                            <div className="mt-auto space-y-2">
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        setInlinePlay({
                                                                            game,
                                                                            liveMode: true,
                                                                        })
                                                                    }
                                                                    className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-zinc-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800 active:scale-95 transition cursor-pointer"
                                                                >
                                                                    <MonitorPlay className="h-3.5 w-3.5 text-[#f7a38e]" />
                                                                    Teach Now
                                                                </button>

                                                                <div className="flex items-center gap-1.5">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => setAssigningGame(game)}
                                                                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-full bg-white/75 border border-white px-3 py-1.5 text-[11px] font-semibold text-zinc-700 hover:bg-white transition cursor-pointer"
                                                                    >
                                                                        <Users className="h-3.5 w-3.5 text-[#f27449]" />
                                                                        Share to Kids
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => {
                                                                            setEditingGame(game);
                                                                            setBuilderOpen(true);
                                                                        }}
                                                                        className="inline-flex items-center justify-center gap-1 rounded-full bg-white/75 border border-white px-3 py-1.5 text-[11px] font-semibold text-zinc-700 hover:bg-white transition cursor-pointer"
                                                                    >
                                                                        <Copy className="h-3 w-3" />
                                                                        Use &amp; Customize
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </motion.div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </section>

                                {/* SECTION 2: MY CREATED GAMES (teacher's own saved custom games) */}
                                <section className="space-y-4">
                                    <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                                        <div>
                                            <div className="flex items-center gap-2.5">
                                                <h2 className="text-lg font-bold tracking-tight text-zinc-900">
                                                    My Created Games
                                                </h2>
                                                <span className="rounded-full bg-white/85 border border-white px-2.5 py-0.5 text-[11px] font-bold text-zinc-700">
                                                    {filteredMyCreatedGames.length}
                                                    {filterType !== "all" || searchQuery.trim()
                                                        ? ` / ${allMyCreatedGames.length}`
                                                        : ""}
                                                </span>
                                            </div>
                                            <p className="text-xs font-medium text-zinc-500 mt-0.5">
                                                Custom games you have created or customized. Edit or delete anytime without affecting default templates.
                                            </p>
                                        </div>

                                        <button
                                            type="button"
                                            onClick={() => {
                                                setEditingGame(null);
                                                setBuilderOpen(true);
                                            }}
                                            className="inline-flex items-center gap-1.5 rounded-full bg-white/85 border border-white px-4 py-2 text-xs font-semibold text-zinc-800 hover:bg-white transition cursor-pointer"
                                        >
                                            <Plus className="h-3.5 w-3.5 text-[#f27449]" />
                                            Create New Game
                                        </button>
                                    </div>

                                    {filteredMyCreatedGames.length === 0 ? (
                                        <div className="rounded-[2rem] games-glass p-10 text-center">
                                            <div className="mx-auto mb-3 h-10 w-10 rounded-full games-orb opacity-80" />
                                            <h3 className="text-base font-bold text-zinc-900">
                                                {allMyCreatedGames.length === 0
                                                    ? "No custom games yet"
                                                    : "No created games match this filter"}
                                            </h3>
                                            <p className="mt-1 text-xs font-medium text-zinc-500">
                                                {allMyCreatedGames.length === 0
                                                    ? "Click Create New Game or Use & Customize on any default template above to save your own version."
                                                    : "Try clearing your search or switching the game type filter."}
                                            </p>
                                        </div>
                                    ) : (
                                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                                            {filteredMyCreatedGames.map((game) => {
                                                const meta = GAME_TYPE_META[game.game_type];
                                                const assignedCount = assignedCountForGame(game.id);

                                                return (
                                                    <motion.div
                                                        key={game.id}
                                                        layout
                                                        whileHover={{ y: -4 }}
                                                        className="flex flex-col rounded-[2rem] games-glass-strong p-2.5 transition"
                                                    >
                                                        <div
                                                            onClick={() =>
                                                                setInlinePlay({
                                                                    game,
                                                                    liveMode: true,
                                                                })
                                                            }
                                                            className={`relative h-36 w-full overflow-hidden rounded-[1.5rem] ${ART_CLASS[game.game_type]} p-4 flex flex-col justify-between cursor-pointer group`}
                                                        >
                                                            <div className="flex items-center justify-between">
                                                                <span className="rounded-full bg-white/80 backdrop-blur-md px-3 py-1 text-[11px] font-semibold text-zinc-700">
                                                                    {meta.shortName}
                                                                </span>
                                                                <span className="text-2xl drop-shadow-xs">
                                                                    {meta.emoji}
                                                                </span>
                                                            </div>

                                                            <div className="flex items-end justify-between gap-2">
                                                                <h3 className="text-lg font-bold tracking-tight text-zinc-900 leading-tight line-clamp-2">
                                                                    {game.title}
                                                                </h3>
                                                                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/90 text-[#f27449] shadow-sm group-hover:scale-110 transition">
                                                                    <ArrowUpRight className="h-4 w-4" />
                                                                </span>
                                                            </div>
                                                        </div>

                                                        <div className="flex flex-1 flex-col px-2.5 pt-3.5 pb-1.5 space-y-3.5">
                                                            <div className="flex items-center justify-between text-[11px] font-semibold text-zinc-500">
                                                                <span>
                                                                    {game.subject} · {game.grade_level}
                                                                </span>
                                                                {assignedCount > 0 && (
                                                                    <span className="rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-emerald-700">
                                                                        {assignedCount} kid
                                                                        {assignedCount > 1 ? "s" : ""}
                                                                    </span>
                                                                )}
                                                            </div>

                                                            <div className="mt-auto space-y-2">
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        setInlinePlay({
                                                                            game,
                                                                            liveMode: true,
                                                                        })
                                                                    }
                                                                    className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-zinc-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800 active:scale-95 transition cursor-pointer"
                                                                >
                                                                    <MonitorPlay className="h-3.5 w-3.5 text-[#f7a38e]" />
                                                                    Teach Now
                                                                </button>

                                                                <div className="flex items-center gap-1.5">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => setAssigningGame(game)}
                                                                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-full bg-white/75 border border-white px-3 py-1.5 text-[11px] font-semibold text-zinc-700 hover:bg-white transition cursor-pointer"
                                                                    >
                                                                        <Users className="h-3.5 w-3.5 text-[#f27449]" />
                                                                        Share to Kids
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => {
                                                                            setEditingGame(game);
                                                                            setBuilderOpen(true);
                                                                        }}
                                                                        className="inline-flex items-center justify-center gap-1 rounded-full bg-white/75 border border-white px-3 py-1.5 text-[11px] font-semibold text-zinc-700 hover:bg-white transition cursor-pointer"
                                                                    >
                                                                        <Pencil className="h-3 w-3" />
                                                                        Edit
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() =>
                                                                            handleDeleteGame(game)
                                                                        }
                                                                        className="flex h-7 w-7 items-center justify-center rounded-full bg-white/75 text-rose-500 hover:bg-rose-50 transition cursor-pointer"
                                                                        title="Delete game"
                                                                    >
                                                                        <Trash2 className="h-3.5 w-3.5" />
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </motion.div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </section>
                            </div>
                        )}
                    </>
                )}
            </div>

            {/* Modals */}
            {builderOpen && (
                <GameBuilderModal
                    initialGame={editingGame}
                    defaultType={filterType === "all" ? "balloon_pop" : filterType}
                    onClose={() => {
                        setBuilderOpen(false);
                        setEditingGame(null);
                    }}
                    onSaved={async (savedGame, launchImmediately) => {
                        setBuilderOpen(false);
                        setEditingGame(null);
                        await refreshAll();
                        if (launchImmediately) {
                            setInlinePlay({ game: savedGame, liveMode: true });
                        }
                    }}
                />
            )}

            {assigningGame && (
                <AssignStudentsModal
                    game={assigningGame}
                    students={students}
                    assignments={assignments}
                    onClose={() => setAssigningGame(null)}
                    onUpdated={refreshAll}
                />
            )}
        </div>
    );
}
