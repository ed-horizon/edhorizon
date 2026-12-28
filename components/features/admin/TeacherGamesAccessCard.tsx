"use client";

import { useState } from "react";
import { Check, ChevronDown, ChevronUp, Gamepad2, Search, SlidersHorizontal } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
    ALL_GAME_TYPES,
    GAME_CATEGORIES,
    GAME_TYPE_META,
    type AccessUserSummary,
    type GameType,
} from "@/lib/games/types";

function getEffectiveSelection(teacher: AccessUserSummary): GameType[] {
    if (!teacher.enabled) return [];
    if (!Array.isArray(teacher.allowed_game_types)) return [...ALL_GAME_TYPES];
    return teacher.allowed_game_types;
}

function formatAccessSummary(teacher: AccessUserSummary): string {
    if (!teacher.enabled) return "No games enabled";
    if (!Array.isArray(teacher.allowed_game_types)) {
        return `All Games (${ALL_GAME_TYPES.length})`;
    }
    if (teacher.allowed_game_types.length === 0) return "No games selected";
    if (teacher.allowed_game_types.length <= 2) {
        return teacher.allowed_game_types
            .map((t) => `${GAME_TYPE_META[t]?.emoji ?? ""} ${GAME_TYPE_META[t]?.shortName ?? t}`)
            .join(", ");
    }
    return `${teacher.allowed_game_types.length} of ${ALL_GAME_TYPES.length} games`;
}

export function TeacherGamesAccessCard({
    initialTeachers,
}: {
    initialTeachers: AccessUserSummary[];
}) {
    const [teachers, setTeachers] = useState<AccessUserSummary[]>(initialTeachers);
    const [search, setSearch] = useState("");
    const [busyId, setBusyId] = useState<string | null>(null);
    const [expandedTeacherId, setExpandedTeacherId] = useState<string | null>(null);
    const [draftSelection, setDraftSelection] = useState<Record<string, GameType[]>>({});

    const openConfigure = (teacher: AccessUserSummary) => {
        if (expandedTeacherId === teacher.id) {
            setExpandedTeacherId(null);
            return;
        }
        setDraftSelection((prev) => ({
            ...prev,
            [teacher.id]: getEffectiveSelection(teacher),
        }));
        setExpandedTeacherId(teacher.id);
    };

    const toggleGameInDraft = (teacherId: string, gameType: GameType) => {
        setDraftSelection((prev) => {
            const current = prev[teacherId] ?? [];
            const next = current.includes(gameType)
                ? current.filter((t) => t !== gameType)
                : [...current, gameType];
            return { ...prev, [teacherId]: next };
        });
    };

    const toggleCategoryInDraft = (teacherId: string, categoryGameTypes: GameType[]) => {
        setDraftSelection((prev) => {
            const current = prev[teacherId] ?? [];
            const allSelected = categoryGameTypes.every((t) => current.includes(t));
            const next = allSelected
                ? current.filter((t) => !categoryGameTypes.includes(t))
                : Array.from(new Set([...current, ...categoryGameTypes]));
            return { ...prev, [teacherId]: next };
        });
    };

    const setDraftPreset = (teacherId: string, types: GameType[]) => {
        setDraftSelection((prev) => ({ ...prev, [teacherId]: [...types] }));
    };

    const toggleTeacher = async (teacher: AccessUserSummary) => {
        setBusyId(teacher.id);
        const next = !teacher.enabled;
        try {
            const res = await fetch("/api/games/access", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    user_id: teacher.id,
                    enabled: next,
                }),
            });
            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.error || "Failed to update Games access");
            }
            const updatedAllowed = Array.isArray(data.access?.allowed_game_types)
                ? (data.access.allowed_game_types as GameType[])
                : null;
            setTeachers((prev) =>
                prev.map((t) =>
                    t.id === teacher.id
                        ? { ...t, enabled: next, allowed_game_types: updatedAllowed }
                        : t
                )
            );
            if (expandedTeacherId === teacher.id) {
                setDraftSelection((prev) => ({
                    ...prev,
                    [teacher.id]: next ? updatedAllowed ?? [...ALL_GAME_TYPES] : [],
                }));
            }
            toast.success(
                next
                    ? `Enabled Games for ${teacher.full_name} (and their students)`
                    : `Disabled Games for ${teacher.full_name}`
            );
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Could not update Games access");
        } finally {
            setBusyId(null);
        }
    };

    const saveGameSelection = async (teacher: AccessUserSummary) => {
        const selected = draftSelection[teacher.id] ?? [];
        const nextEnabled = selected.length > 0;
        const payloadAllowed =
            selected.length === ALL_GAME_TYPES.length ? null : selected;

        setBusyId(teacher.id);
        try {
            const res = await fetch("/api/games/access", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    user_id: teacher.id,
                    enabled: nextEnabled,
                    allowed_game_types: payloadAllowed,
                }),
            });
            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.error || "Failed to save game permissions");
            }
            const savedAllowed = Array.isArray(data.access?.allowed_game_types)
                ? (data.access.allowed_game_types as GameType[])
                : null;
            setTeachers((prev) =>
                prev.map((t) =>
                    t.id === teacher.id
                        ? { ...t, enabled: nextEnabled, allowed_game_types: savedAllowed }
                        : t
                )
            );
            toast.success(
                !nextEnabled
                    ? `Disabled Games for ${teacher.full_name}`
                    : savedAllowed === null
                      ? `Enabled all games for ${teacher.full_name}`
                      : `Updated ${selected.length} game${selected.length > 1 ? "s" : ""} for ${teacher.full_name}`
            );
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Could not save game permissions");
        } finally {
            setBusyId(null);
        }
    };

    const filtered = teachers.filter(
        (t) =>
            t.full_name.toLowerCase().includes(search.toLowerCase()) ||
            t.email.toLowerCase().includes(search.toLowerCase())
    );
    const enabledCount = teachers.filter((t) => t.enabled).length;

    return (
        <Card>
            <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
                            <Gamepad2 className="h-5 w-5" />
                        </div>
                        <div>
                            <CardTitle>Learning Games Access (Teachers)</CardTitle>
                            <CardDescription>
                                Enable all games or pick specific subject &amp; music games per teacher
                                (e.g. Guitar only for a guitar teacher). ({enabledCount} of{" "}
                                {teachers.length} enabled)
                            </CardDescription>
                        </div>
                    </div>
                    <div className="relative w-full sm:w-64">
                        <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search teachers..."
                            className="pl-9"
                        />
                    </div>
                </div>
            </CardHeader>
            <CardContent>
                {filtered.length === 0 ? (
                    <p className="text-sm text-muted-foreground py-4 text-center">
                        No teachers found.
                    </p>
                ) : (
                    <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
                        {filtered.map((teacher) => {
                            const isExpanded = expandedTeacherId === teacher.id;
                            const currentDraft =
                                draftSelection[teacher.id] ?? getEffectiveSelection(teacher);

                            return (
                                <div
                                    key={teacher.id}
                                    className="rounded-xl border bg-card transition overflow-hidden"
                                >
                                    <div className="flex flex-wrap items-center justify-between gap-3 p-3.5">
                                        <div className="min-w-0 flex-1">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <p className="text-sm font-semibold truncate">
                                                    {teacher.full_name}
                                                </p>
                                                <span
                                                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                                                        teacher.enabled
                                                            ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                                                            : "bg-muted text-muted-foreground"
                                                    }`}
                                                >
                                                    {formatAccessSummary(teacher)}
                                                </span>
                                            </div>
                                            <p className="text-xs text-muted-foreground truncate mt-0.5">
                                                {teacher.email}
                                            </p>
                                        </div>

                                        <div className="flex items-center gap-2 shrink-0">
                                            <button
                                                type="button"
                                                onClick={() => openConfigure(teacher)}
                                                className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold text-foreground hover:bg-muted transition cursor-pointer"
                                            >
                                                <SlidersHorizontal className="h-3.5 w-3.5 text-indigo-600" />
                                                <span>Configure Games</span>
                                                {isExpanded ? (
                                                    <ChevronUp className="h-3.5 w-3.5" />
                                                ) : (
                                                    <ChevronDown className="h-3.5 w-3.5" />
                                                )}
                                            </button>

                                            <button
                                                type="button"
                                                disabled={busyId === teacher.id}
                                                onClick={() => toggleTeacher(teacher)}
                                                className={`shrink-0 rounded-full px-3.5 py-1 text-xs font-semibold transition cursor-pointer ${
                                                    teacher.enabled
                                                        ? "bg-emerald-600 text-white hover:bg-emerald-700"
                                                        : "bg-slate-200 text-slate-700 hover:bg-slate-300"
                                                }`}
                                            >
                                                {busyId === teacher.id
                                                    ? "..."
                                                    : teacher.enabled
                                                      ? "Enabled"
                                                      : "Disabled"}
                                            </button>
                                        </div>
                                    </div>

                                    {isExpanded && (
                                        <div className="border-t bg-muted/25 p-4 space-y-4">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <p className="text-xs font-semibold text-muted-foreground">
                                                    Select which games{" "}
                                                    <span className="text-foreground">
                                                        {teacher.full_name}
                                                    </span>{" "}
                                                    can access ({currentDraft.length} of{" "}
                                                    {ALL_GAME_TYPES.length} selected)
                                                </p>
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setDraftPreset(
                                                                teacher.id,
                                                                ALL_GAME_TYPES
                                                            )
                                                        }
                                                        className="rounded-full border bg-background px-2.5 py-1 text-[11px] font-semibold hover:bg-muted transition cursor-pointer"
                                                    >
                                                        Select All
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setDraftPreset(teacher.id, [])
                                                        }
                                                        className="rounded-full border bg-background px-2.5 py-1 text-[11px] font-semibold text-muted-foreground hover:bg-muted transition cursor-pointer"
                                                    >
                                                        Clear All
                                                    </button>
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                                {GAME_CATEGORIES.map((category) => {
                                                    const selectedInCat = category.gameTypes.filter(
                                                        (t) => currentDraft.includes(t)
                                                    ).length;
                                                    const allInCatSelected =
                                                        selectedInCat === category.gameTypes.length;

                                                    return (
                                                        <div
                                                            key={category.id}
                                                            className="rounded-xl border bg-background p-3 space-y-2.5"
                                                        >
                                                            <div className="flex items-start justify-between gap-2">
                                                                <div>
                                                                    <p className="text-xs font-bold text-foreground flex items-center gap-1.5">
                                                                        <span>{category.emoji}</span>
                                                                        <span>{category.label}</span>
                                                                    </p>
                                                                    <p className="text-[11px] text-muted-foreground">
                                                                        {category.subtitle}
                                                                    </p>
                                                                </div>
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        toggleCategoryInDraft(
                                                                            teacher.id,
                                                                            category.gameTypes
                                                                        )
                                                                    }
                                                                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold transition cursor-pointer ${
                                                                        allInCatSelected
                                                                            ? "bg-indigo-600 text-white hover:bg-indigo-700"
                                                                            : "bg-muted text-muted-foreground hover:text-foreground"
                                                                    }`}
                                                                >
                                                                    {allInCatSelected
                                                                        ? "All On"
                                                                        : "Enable All"}
                                                                </button>
                                                            </div>

                                                            <div className="flex flex-wrap gap-1.5">
                                                                {category.gameTypes.map((gt) => {
                                                                    const meta = GAME_TYPE_META[gt];
                                                                    const checked =
                                                                        currentDraft.includes(gt);
                                                                    return (
                                                                        <button
                                                                            key={gt}
                                                                            type="button"
                                                                            onClick={() =>
                                                                                toggleGameInDraft(
                                                                                    teacher.id,
                                                                                    gt
                                                                                )
                                                                            }
                                                                            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                                                                                checked
                                                                                    ? "border-emerald-600 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
                                                                                    : "border-border bg-muted/40 text-muted-foreground hover:bg-muted"
                                                                            }`}
                                                                        >
                                                                            <span>{meta.emoji}</span>
                                                                            <span>{meta.shortName}</span>
                                                                            {checked && (
                                                                                <Check className="h-3 w-3 text-emerald-600" />
                                                                            )}
                                                                        </button>
                                                                    );
                                                                })}
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>

                                            <div className="flex items-center justify-end gap-2 pt-1">
                                                <button
                                                    type="button"
                                                    onClick={() => setExpandedTeacherId(null)}
                                                    className="rounded-full border px-3.5 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-muted transition cursor-pointer"
                                                >
                                                    Cancel
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={busyId === teacher.id}
                                                    onClick={() => saveGameSelection(teacher)}
                                                    className="rounded-full bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 transition cursor-pointer"
                                                >
                                                    {busyId === teacher.id
                                                        ? "Saving..."
                                                        : "Save Game Access"}
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
