"use client";

import { useState } from "react";
import { Check, ChevronDown, ChevronUp, Search, ShieldCheck, SlidersHorizontal, UserCheck } from "lucide-react";
import { toast } from "sonner";
import {
    ALL_GAME_TYPES,
    GAME_CATEGORIES,
    GAME_TYPE_META,
    type AccessUserSummary,
    type GameType,
} from "@/lib/games/types";

interface AccessPermissionsPanelProps {
    teachers: AccessUserSummary[];
    onRefresh: () => void;
}

function getEffectiveSelection(teacher: AccessUserSummary): GameType[] {
    if (!teacher.enabled) return [];
    if (!Array.isArray(teacher.allowed_game_types)) return [...ALL_GAME_TYPES];
    return teacher.allowed_game_types;
}

function formatAccessSummary(teacher: AccessUserSummary): string {
    if (!teacher.enabled) return "Disabled";
    if (!Array.isArray(teacher.allowed_game_types)) {
        return `All Games (${ALL_GAME_TYPES.length})`;
    }
    if (teacher.allowed_game_types.length === 0) return "No games";
    if (teacher.allowed_game_types.length <= 2) {
        return teacher.allowed_game_types
            .map((t) => `${GAME_TYPE_META[t]?.emoji ?? ""} ${GAME_TYPE_META[t]?.shortName ?? t}`)
            .join(", ");
    }
    return `${teacher.allowed_game_types.length} of ${ALL_GAME_TYPES.length} games`;
}

export function AccessPermissionsPanel({
    teachers,
    onRefresh,
}: AccessPermissionsPanelProps) {
    const [teacherSearch, setTeacherSearch] = useState("");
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

    const toggleTeacherAccess = async (teacher: AccessUserSummary) => {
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
            if (!res.ok) {
                const err = await res.json();
                throw new Error(err.error || "Permission update failed");
            }
            toast.success(
                next
                    ? `Enabled Games for ${teacher.full_name} (and their associated students)`
                    : `Disabled Games for ${teacher.full_name}`
            );
            onRefresh();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Failed to update access");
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
            toast.success(
                !nextEnabled
                    ? `Disabled Games for ${teacher.full_name}`
                    : payloadAllowed === null
                      ? `Enabled all games for ${teacher.full_name}`
                      : `Enabled ${selected.length} game${selected.length > 1 ? "s" : ""} for ${teacher.full_name}`
            );
            onRefresh();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Failed to save game permissions");
        } finally {
            setBusyId(null);
        }
    };

    const filteredTeachers = teachers.filter(
        (t) =>
            t.full_name.toLowerCase().includes(teacherSearch.toLowerCase()) ||
            t.email.toLowerCase().includes(teacherSearch.toLowerCase())
    );

    const enabledTeachersCount = teachers.filter((t) => t.enabled).length;

    return (
        <div className="space-y-6">
            <div className="rounded-[2rem] games-glass-strong games-dot-grid p-6">
                <div className="flex items-start gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full games-orb text-white">
                        <ShieldCheck className="h-5 w-5" />
                    </div>
                    <div>
                        <h2 className="text-xl font-bold tracking-tight text-zinc-900">
                            Teacher Games Access (Admin Only)
                        </h2>
                        <p className="mt-1 text-sm text-zinc-500">
                            Enable all games or pick specific subject &amp; arts/music games per
                            teacher (for example, enable Guitar only for a guitar teacher).
                        </p>
                    </div>
                </div>
            </div>

            <div className="rounded-[2rem] games-glass-strong p-6 space-y-4">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#f27449] shadow-xs">
                            <UserCheck className="h-5 w-5" />
                        </div>
                        <div>
                            <h3 className="text-base font-bold text-zinc-900">
                                Teachers
                            </h3>
                            <p className="text-xs font-medium text-zinc-500">
                                {enabledTeachersCount} of {teachers.length} enabled
                            </p>
                        </div>
                    </div>
                </div>

                <div className="relative">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
                    <input
                        type="text"
                        value={teacherSearch}
                        onChange={(e) => setTeacherSearch(e.target.value)}
                        placeholder="Search teacher by name or email..."
                        className="w-full rounded-full border border-white bg-white/80 pl-10 pr-4 py-2.5 text-sm font-medium focus:bg-white focus:outline-none"
                    />
                </div>

                <div className="max-h-[540px] overflow-y-auto space-y-2.5 pr-1">
                    {filteredTeachers.length === 0 ? (
                        <p className="rounded-2xl bg-white/60 p-6 text-center text-sm font-medium text-zinc-500">
                            No teachers found.
                        </p>
                    ) : (
                        filteredTeachers.map((teacher) => {
                            const isExpanded = expandedTeacherId === teacher.id;
                            const currentDraft =
                                draftSelection[teacher.id] ?? getEffectiveSelection(teacher);

                            return (
                                <div
                                    key={teacher.id}
                                    className="rounded-2xl border border-white bg-white/75 overflow-hidden transition"
                                >
                                    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                                        <div className="min-w-0 flex-1">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <p className="text-sm font-bold text-zinc-900 truncate">
                                                    {teacher.full_name}
                                                </p>
                                                <span
                                                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                                        teacher.enabled
                                                            ? "bg-indigo-50 text-indigo-700"
                                                            : "bg-zinc-100 text-zinc-500"
                                                    }`}
                                                >
                                                    {formatAccessSummary(teacher)}
                                                </span>
                                            </div>
                                            <p className="text-xs font-medium text-zinc-500 truncate">
                                                {teacher.email}
                                            </p>
                                        </div>

                                        <div className="flex items-center gap-2 shrink-0">
                                            <button
                                                type="button"
                                                onClick={() => openConfigure(teacher)}
                                                className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 transition cursor-pointer"
                                            >
                                                <SlidersHorizontal className="h-3.5 w-3.5 text-[#f27449]" />
                                                <span>Configure</span>
                                                {isExpanded ? (
                                                    <ChevronUp className="h-3.5 w-3.5" />
                                                ) : (
                                                    <ChevronDown className="h-3.5 w-3.5" />
                                                )}
                                            </button>

                                            <button
                                                type="button"
                                                disabled={busyId === teacher.id}
                                                onClick={() => toggleTeacherAccess(teacher)}
                                                className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-bold transition cursor-pointer ${
                                                    teacher.enabled
                                                        ? "bg-emerald-600 text-white hover:bg-emerald-700"
                                                        : "bg-zinc-200 text-zinc-700 hover:bg-zinc-300"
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
                                        <div className="border-t border-zinc-100 bg-white/90 p-4 space-y-4">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <p className="text-xs font-semibold text-zinc-500">
                                                    Choose enabled games ({currentDraft.length} of{" "}
                                                    {ALL_GAME_TYPES.length} selected)
                                                </p>
                                                <div className="flex items-center gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setDraftSelection((prev) => ({
                                                                ...prev,
                                                                [teacher.id]: [...ALL_GAME_TYPES],
                                                            }))
                                                        }
                                                        className="rounded-full border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-zinc-700 hover:bg-zinc-50 cursor-pointer"
                                                    >
                                                        Select All
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setDraftSelection((prev) => ({
                                                                ...prev,
                                                                [teacher.id]: [],
                                                            }))
                                                        }
                                                        className="rounded-full border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-zinc-500 hover:bg-zinc-50 cursor-pointer"
                                                    >
                                                        Clear All
                                                    </button>
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                                {GAME_CATEGORIES.map((category) => {
                                                    const allInCat = category.gameTypes.every((t) =>
                                                        currentDraft.includes(t)
                                                    );
                                                    return (
                                                        <div
                                                            key={category.id}
                                                            className="rounded-xl border border-zinc-100 bg-zinc-50/60 p-3 space-y-2.5"
                                                        >
                                                            <div className="flex items-start justify-between gap-2">
                                                                <div>
                                                                    <p className="text-xs font-bold text-zinc-900 flex items-center gap-1.5">
                                                                        <span>{category.emoji}</span>
                                                                        <span>{category.label}</span>
                                                                    </p>
                                                                    <p className="text-[11px] text-zinc-500">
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
                                                                        allInCat
                                                                            ? "bg-zinc-900 text-white"
                                                                            : "bg-white border border-zinc-200 text-zinc-600 hover:text-zinc-900"
                                                                    }`}
                                                                >
                                                                    {allInCat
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
                                                                                    ? "border-emerald-500 bg-emerald-50 text-emerald-800"
                                                                                    : "border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100"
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

                                            <div className="flex items-center justify-end gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => setExpandedTeacherId(null)}
                                                    className="rounded-full border border-zinc-200 px-3.5 py-1.5 text-xs font-semibold text-zinc-600 hover:bg-zinc-50 cursor-pointer"
                                                >
                                                    Cancel
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={busyId === teacher.id}
                                                    onClick={() => saveGameSelection(teacher)}
                                                    className="rounded-full bg-zinc-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50 cursor-pointer"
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
                        })
                    )}
                </div>
            </div>
        </div>
    );
}
