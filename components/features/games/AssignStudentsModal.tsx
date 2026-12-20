"use client";

import { useState } from "react";
import { Check, Search, Users, X, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import type { AccessUserSummary, GameAssignment, LearningGame } from "@/lib/games/types";

interface AssignStudentsModalProps {
    game: LearningGame;
    students: AccessUserSummary[];
    assignments: GameAssignment[];
    onClose: () => void;
    onUpdated: () => void;
}

export function AssignStudentsModal({
    game,
    students,
    assignments,
    onClose,
    onUpdated,
}: AssignStudentsModalProps) {
    const [search, setSearch] = useState("");
    const [savingId, setSavingId] = useState<string | null>(null);

    const assignedSet = new Set(
        assignments
            .filter((a) => a.game_id === game.id && a.is_enabled)
            .map((a) => a.student_id)
    );

    const filtered = students.filter(
        (s) =>
            s.full_name.toLowerCase().includes(search.toLowerCase()) ||
            s.email.toLowerCase().includes(search.toLowerCase())
    );

    const toggleStudent = async (student: AccessUserSummary) => {
        const nextEnabled = !assignedSet.has(student.id);
        setSavingId(student.id);
        try {
            const res = await fetch("/api/games/assign", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    game_id: game.id,
                    student_id: student.id,
                    is_enabled: nextEnabled,
                    auto_enable_access: true,
                }),
            });
            if (!res.ok) {
                const err = await res.json();
                throw new Error(err.error || "Could not update assignment");
            }
            toast.success(
                nextEnabled
                    ? `Shared "${game.title}" with ${student.full_name}`
                    : `Removed "${game.title}" from ${student.full_name}`
            );
            onUpdated();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Failed to assign");
        } finally {
            setSavingId(null);
        }
    };

    const assignAllVisible = async () => {
        if (filtered.length === 0) return;
        setSavingId("__all__");
        try {
            const res = await fetch("/api/games/assign", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    game_id: game.id,
                    student_ids: filtered.map((s) => s.id),
                    is_enabled: true,
                    auto_enable_access: true,
                }),
            });
            if (!res.ok) throw new Error("Failed to assign");
            toast.success(`Shared with ${filtered.length} student(s)`);
            onUpdated();
        } catch {
            toast.error("Could not share with all students");
        } finally {
            setSavingId(null);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/35 backdrop-blur-md p-4">
            <div className="w-full max-w-lg rounded-[2.25rem] bg-[#f8f7fa]/95 backdrop-blur-2xl shadow-2xl border-2 border-white overflow-hidden">
                <div className="flex items-center justify-between border-b border-white/80 px-6 py-4 bg-white/60">
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-full games-orb text-white">
                            <Users className="h-5 w-5" />
                        </div>
                        <div>
                            <h3 className="text-base font-bold tracking-tight text-zinc-900">
                                Share with Selected Students
                            </h3>
                            <p className="text-xs font-medium text-zinc-500 truncate max-w-[280px]">
                                {game.title}
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-zinc-500 hover:bg-zinc-100 shadow-xs cursor-pointer"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                <div className="p-6 space-y-4">
                    <div className="flex items-center gap-2">
                        <div className="relative flex-1">
                            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search student by name or email..."
                                className="w-full rounded-2xl border border-slate-200 bg-slate-50 pl-10 pr-4 py-2.5 text-sm font-medium focus:border-indigo-400 focus:bg-white focus:outline-none"
                            />
                        </div>
                        {filtered.length > 0 && (
                            <button
                                type="button"
                                disabled={savingId === "__all__"}
                                onClick={assignAllVisible}
                                className="shrink-0 rounded-2xl bg-indigo-100 px-3.5 py-2.5 text-xs font-extrabold text-indigo-700 hover:bg-indigo-200 transition cursor-pointer"
                            >
                                Enable All ({filtered.length})
                            </button>
                        )}
                    </div>

                    <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                        <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                        Select which of your associated students can see and play this game.
                    </p>

                    <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                        {filtered.length === 0 ? (
                            <div className="rounded-2xl bg-slate-50 p-6 text-center text-sm font-semibold text-slate-500">
                                No students found in your roster yet.
                            </div>
                        ) : (
                            filtered.map((student) => {
                                const isAssigned = assignedSet.has(student.id);
                                const isBusy = savingId === student.id;
                                return (
                                    <button
                                        key={student.id}
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => toggleStudent(student)}
                                        className={`w-full flex items-center justify-between rounded-2xl border-2 px-4 py-3 text-left transition cursor-pointer ${
                                            isAssigned
                                                ? "border-emerald-300 bg-emerald-50/70"
                                                : "border-slate-100 bg-white hover:border-slate-200"
                                        }`}
                                    >
                                        <div>
                                            <p className="text-sm font-extrabold text-slate-900">
                                                {student.full_name}
                                            </p>
                                            <p className="text-xs font-medium text-slate-500">
                                                {student.email}
                                            </p>
                                        </div>
                                        <span
                                            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold ${
                                                isAssigned
                                                    ? "bg-emerald-600 text-white"
                                                    : "bg-slate-100 text-slate-600"
                                            }`}
                                        >
                                            {isAssigned && <Check className="h-3.5 w-3.5" />}
                                            {isBusy
                                                ? "Saving..."
                                                : isAssigned
                                                  ? "Enabled"
                                                  : "Enable"}
                                        </span>
                                    </button>
                                );
                            })
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
