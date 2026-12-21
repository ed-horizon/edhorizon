export const MIN_CLASS_DURATION_HOURS = 0.5;
export const MAX_CLASS_DURATION_HOURS = 6;

export interface ClassDurationOption {
    value: string;
    hours: number;
    label: string;
}

export const CLASS_DURATION_OPTIONS: ClassDurationOption[] = [
    { value: "0.5", hours: 0.5, label: "30 mins (0.5 hr)" },
    { value: "0.75", hours: 0.75, label: "45 mins (0.75 hr)" },
    { value: "1", hours: 1, label: "1 hour (1.0 hr)" },
    { value: "1.5", hours: 1.5, label: "1.5 hours (90 mins)" },
    { value: "2", hours: 2, label: "2 hours" },
    { value: "2.5", hours: 2.5, label: "2.5 hours" },
    { value: "3", hours: 3, label: "3 hours" },
    { value: "4", hours: 4, label: "4 hours" },
];

/**
 * Normalize numeric or string hour values so Radix Select matches canonical option values.
 */
export function normalizeDurationOptionValue(raw: unknown): string {
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed <= 0) {
        return "1";
    }
    return String(Number(parsed.toFixed(2)));
}

/**
 * Return preset options plus the existing value if an active schedule uses a custom valid duration.
 */
export function getDurationOptionsWithCurrent(raw: unknown): ClassDurationOption[] {
    const normalized = normalizeDurationOptionValue(raw);
    if (CLASS_DURATION_OPTIONS.some((opt) => opt.value === normalized)) {
        return CLASS_DURATION_OPTIONS;
    }
    const hours = Number(normalized);
    if (!Number.isFinite(hours) || hours < MIN_CLASS_DURATION_HOURS || hours > MAX_CLASS_DURATION_HOURS) {
        return CLASS_DURATION_OPTIONS;
    }
    return [
        ...CLASS_DURATION_OPTIONS,
        { value: normalized, hours, label: `${hours} hrs` },
    ].sort((a, b) => a.hours - b.hours);
}

/**
 * Validate class duration_hours against realistic session bounds (preventing minutes like 30 or 45).
 */
export function validateClassDurationHours(
    raw: unknown
): { ok: true; hours: number } | { ok: false; error: string } {
    if (raw === null || raw === undefined || raw === "") {
        return {
            ok: false,
            error: "Class duration is required.",
        };
    }

    const hours = typeof raw === "number" ? raw : Number(raw);
    if (!Number.isFinite(hours)) {
        return {
            ok: false,
            error: "Class duration must be a valid number in hours.",
        };
    }

    if (hours < MIN_CLASS_DURATION_HOURS) {
        return {
            ok: false,
            error: `Duration must be at least ${MIN_CLASS_DURATION_HOURS} hours (30 mins).`,
        };
    }

    if (hours > MAX_CLASS_DURATION_HOURS) {
        return {
            ok: false,
            error: `Duration must be in hours (${MIN_CLASS_DURATION_HOURS} to ${MAX_CLASS_DURATION_HOURS} hours), not minutes. For a 30-minute class, select 0.5 hours.`,
        };
    }

    return { ok: true, hours: Number(hours.toFixed(2)) };
}
