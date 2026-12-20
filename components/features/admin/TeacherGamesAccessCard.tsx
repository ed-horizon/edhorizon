"use client";

import { useState } from "react";
import { Gamepad2, Search } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { AccessUserSummary } from "@/lib/games/types";

export function TeacherGamesAccessCard({
    initialTeachers,
}: {
    initialTeachers: AccessUserSummary[];
}) {
    const [teachers, setTeachers] = useState<AccessUserSummary[]>(initialTeachers);
    const [search, setSearch] = useState("");
    const [busyId, setBusyId] = useState<string | null>(null);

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
            if (!res.ok) {
                const err = await res.json();
                throw new Error(err.error || "Failed to update Games access");
            }
            setTeachers((prev) =>
                prev.map((t) => (t.id === teacher.id ? { ...t, enabled: next } : t))
            );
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
                                Only enabled teachers (and all students assigned to them) can access
                                the Games module. ({enabledCount} of {teachers.length} enabled)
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
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 max-h-80 overflow-y-auto pr-1">
                        {filtered.map((teacher) => (
                            <div
                                key={teacher.id}
                                className="flex items-center justify-between gap-3 rounded-xl border p-3 bg-card"
                            >
                                <div className="min-w-0">
                                    <p className="text-sm font-semibold truncate">
                                        {teacher.full_name}
                                    </p>
                                    <p className="text-xs text-muted-foreground truncate">
                                        {teacher.email}
                                    </p>
                                </div>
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
                        ))}
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
