"use client";

import { useState } from "react";
import { Search, ShieldCheck, UserCheck } from "lucide-react";
import { toast } from "sonner";
import type { AccessUserSummary } from "@/lib/games/types";

interface AccessPermissionsPanelProps {
    teachers: AccessUserSummary[];
    onRefresh: () => void;
}

export function AccessPermissionsPanel({
    teachers,
    onRefresh,
}: AccessPermissionsPanelProps) {
    const [teacherSearch, setTeacherSearch] = useState("");
    const [busyId, setBusyId] = useState<string | null>(null);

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
                            Enable Games for selected teachers below. Once a teacher is enabled, all
                            students associated with that teacher automatically get Games access and
                            can play any game the teacher shares with them.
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

                <div className="max-h-[460px] overflow-y-auto space-y-2 pr-1">
                    {filteredTeachers.length === 0 ? (
                        <p className="rounded-2xl bg-white/60 p-6 text-center text-sm font-medium text-zinc-500">
                            No teachers found.
                        </p>
                    ) : (
                        filteredTeachers.map((teacher) => (
                            <div
                                key={teacher.id}
                                className="flex items-center justify-between rounded-2xl border border-white bg-white/75 px-4 py-3 hover:bg-white transition"
                            >
                                <div className="min-w-0">
                                    <p className="text-sm font-bold text-zinc-900 truncate">
                                        {teacher.full_name}
                                    </p>
                                    <p className="text-xs font-medium text-zinc-500 truncate">
                                        {teacher.email}
                                    </p>
                                </div>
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
                        ))
                    )}
                </div>
            </div>
        </div>
    );
}
