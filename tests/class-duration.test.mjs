import test from "node:test";
import assert from "node:assert/strict";
import {
    CLASS_DURATION_OPTIONS,
    getDurationOptionsWithCurrent,
    normalizeDurationOptionValue,
    validateClassDurationHours,
} from "../lib/class-duration.ts";

test("accepts standard class durations in hours", () => {
    for (const hours of [0.5, 0.75, 1, 1.5, 2, 4, 6]) {
        const res = validateClassDurationHours(hours);
        assert.equal(res.ok, true);
        if (res.ok) {
            assert.equal(res.hours, hours);
        }
    }
});

test("rejects minute-like values such as 30, 45, or 60 with clear guidance", () => {
    for (const badHours of [30, 45, 60, "30"]) {
        const res = validateClassDurationHours(badHours);
        assert.equal(res.ok, false);
        if (!res.ok) {
            assert.match(res.error, /not minutes/i);
            assert.match(res.error, /0\.5 hours/i);
        }
    }
});

test("rejects zero, negative, empty, and non-numeric durations", () => {
    for (const badValue of [0, -1, 0.25, "", null, undefined, "abc", NaN]) {
        const res = validateClassDurationHours(badValue);
        assert.equal(res.ok, false);
    }
});

test("normalizes duration option strings and preserves valid custom schedule durations", () => {
    assert.equal(normalizeDurationOptionValue("1.0"), "1");
    assert.equal(normalizeDurationOptionValue("0.50"), "0.5");
    assert.equal(normalizeDurationOptionValue(null), "1");

    const standard = getDurationOptionsWithCurrent("1.0");
    assert.equal(standard.length, CLASS_DURATION_OPTIONS.length);

    const custom = getDurationOptionsWithCurrent(1.25);
    assert.equal(custom.some((o) => o.value === "1.25" && o.hours === 1.25), true);
});
