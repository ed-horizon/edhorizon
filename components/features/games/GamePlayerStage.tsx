"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, MonitorPlay, RotateCcw, Volume2, VolumeX, Sparkles } from "lucide-react";
import {
    GAME_TYPE_META,
    type AbacusConfig,
    type BalloonPopConfig,
    type FrogHopperConfig,
    type GuitarStudioConfig,
    type LearningGame,
    type MatchFollowingConfig,
    type MathBalanceConfig,
    type MemoryMatchConfig,
    type MonsterSortConfig,
    type PianoStudioConfig,
    type WordTrainConfig,
} from "@/lib/games/types";
import { isSoundMuted, setSoundMuted } from "@/lib/games/sound";
import { BalloonPopGame } from "./engines/BalloonPopGame";
import { MonsterSortGame } from "./engines/MonsterSortGame";
import { WordTrainGame } from "./engines/WordTrainGame";
import { MemoryMatchGame } from "./engines/MemoryMatchGame";
import { FrogHopperGame } from "./engines/FrogHopperGame";
import { MathBalanceGame } from "./engines/MathBalanceGame";
import { MatchFollowingGame } from "./engines/MatchFollowingGame";
import { AbacusGame } from "./engines/AbacusGame";
import { GuitarStudioGame } from "./engines/GuitarStudioGame";
import { PianoStudioGame } from "./engines/PianoStudioGame";
import { GameCelebration } from "./GameCelebration";

interface GamePlayerStageProps {
    game: LearningGame;
    initialLiveMode: boolean;
    canToggleLiveMode: boolean;
    onBackHref?: string;
    onCloseInline?: () => void;
}

export function GamePlayerStage({
    game,
    initialLiveMode,
    canToggleLiveMode,
    onBackHref = "/games",
    onCloseInline,
}: GamePlayerStageProps) {
    const router = useRouter();
    const [liveMode, setLiveMode] = useState(initialLiveMode);
    const [muted, setMuted] = useState(() => isSoundMuted());
    const [runKey, setRunKey] = useState(0);
    const [result, setResult] = useState<{ score: number; total: number; stars: number } | null>(
        null
    );
    const startedAtRef = useRef<number>(0);

    useEffect(() => {
        startedAtRef.current = Date.now();
    }, [runKey]);

    const meta = GAME_TYPE_META[game.game_type];

    const toggleMute = () => {
        const next = !muted;
        setMuted(next);
        setSoundMuted(next);
    };

    const handleRestart = () => {
        setResult(null);
        startedAtRef.current = Date.now();
        setRunKey((k) => k + 1);
    };

    const handleComplete = async (res: { score: number; total: number; stars: number }) => {
        setResult(res);
        const durationSeconds = Math.max(
            1,
            Math.round((Date.now() - startedAtRef.current) / 1000)
        );
        try {
            await fetch("/api/games/sessions", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    game_id: game.id,
                    mode: liveMode ? "live" : "student",
                    score: res.score,
                    total: res.total,
                    stars: res.stars,
                    duration_seconds: durationSeconds,
                }),
            });
        } catch {
            // Non-blocking
        }
    };

    const handleBack = () => {
        if (onCloseInline) {
            onCloseInline();
        } else {
            router.push(onBackHref);
        }
    };

    return (
        <div className="mx-auto w-full max-w-5xl space-y-5">
            {/* Stage Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-full games-glass-strong px-4 py-2.5">
                <div className="flex items-center gap-3">
                    <button
                        type="button"
                        onClick={handleBack}
                        className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-zinc-800 shadow-xs hover:bg-zinc-50 transition cursor-pointer"
                    >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        Back
                    </button>
                    <div>
                        <div className="flex items-center gap-2">
                            <span className="text-lg">{meta.emoji}</span>
                            <h1 className="text-base sm:text-lg font-bold tracking-tight text-zinc-900">
                                {game.title}
                            </h1>
                            {liveMode && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-zinc-900 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                                    <Sparkles className="h-3 w-3 text-[#f7a38e]" />
                                    Live Teach
                                </span>
                            )}
                        </div>
                        <p className="text-[11px] font-medium text-zinc-500">
                            {meta.name} · {game.subject} · {game.grade_level}
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    {canToggleLiveMode && (
                        <button
                            type="button"
                            onClick={() => setLiveMode((v) => !v)}
                            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
                                liveMode
                                    ? "bg-zinc-900 text-white shadow-sm"
                                    : "bg-white text-zinc-700 hover:bg-zinc-50"
                            }`}
                            title="Toggle Live Class Mode (adds number badges for screen-sharing)"
                        >
                            <MonitorPlay className={`h-3.5 w-3.5 ${liveMode ? "text-[#f7a38e]" : "text-[#f27449]"}`} />
                            {liveMode ? "Live Mode ON" : "Live Mode"}
                        </button>
                    )}

                    <button
                        type="button"
                        onClick={handleRestart}
                        className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 transition cursor-pointer"
                        title="Restart round"
                    >
                        <RotateCcw className="h-3.5 w-3.5 text-[#f27449]" />
                        Restart
                    </button>

                    <button
                        type="button"
                        onClick={toggleMute}
                        className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-zinc-700 hover:bg-zinc-50 transition cursor-pointer"
                        title={muted ? "Unmute sounds" : "Mute sounds"}
                    >
                        {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                    </button>
                </div>
            </div>

            {/* Active Game Engine */}
            <div key={runKey}>
                {game.game_type === "balloon_pop" && (
                    <BalloonPopGame
                        config={game.config as BalloonPopConfig}
                        liveMode={liveMode}
                        onComplete={handleComplete}
                    />
                )}
                {game.game_type === "monster_sort" && (
                    <MonsterSortGame
                        config={game.config as MonsterSortConfig}
                        liveMode={liveMode}
                        onComplete={handleComplete}
                    />
                )}
                {game.game_type === "word_train" && (
                    <WordTrainGame
                        config={game.config as WordTrainConfig}
                        liveMode={liveMode}
                        onComplete={handleComplete}
                    />
                )}
                {game.game_type === "memory_match" && (
                    <MemoryMatchGame
                        config={game.config as MemoryMatchConfig}
                        liveMode={liveMode}
                        onComplete={handleComplete}
                    />
                )}
                {game.game_type === "frog_hopper" && (
                    <FrogHopperGame
                        config={game.config as FrogHopperConfig}
                        liveMode={liveMode}
                        onComplete={handleComplete}
                    />
                )}
                {game.game_type === "math_balance" && (
                    <MathBalanceGame
                        config={game.config as MathBalanceConfig}
                        liveMode={liveMode}
                        onComplete={handleComplete}
                    />
                )}
                {game.game_type === "match_following" && (
                    <MatchFollowingGame
                        config={game.config as MatchFollowingConfig}
                        liveMode={liveMode}
                        onComplete={handleComplete}
                    />
                )}
                {game.game_type === "abacus_master" && (
                    <AbacusGame
                        config={game.config as AbacusConfig}
                        liveMode={liveMode}
                        onComplete={handleComplete}
                    />
                )}
                {game.game_type === "guitar_studio" && (
                    <GuitarStudioGame
                        config={game.config as GuitarStudioConfig}
                        liveMode={liveMode}
                        onComplete={handleComplete}
                    />
                )}
                {game.game_type === "piano_studio" && (
                    <PianoStudioGame
                        config={game.config as PianoStudioConfig}
                        liveMode={liveMode}
                        onComplete={handleComplete}
                    />
                )}
            </div>

            {result && (
                <GameCelebration
                    score={result.score}
                    total={result.total}
                    stars={result.stars}
                    liveMode={liveMode}
                    onPlayAgain={handleRestart}
                    onBack={handleBack}
                />
            )}
        </div>
    );
}
