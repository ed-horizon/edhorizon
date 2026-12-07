import test from "node:test";
import assert from "node:assert/strict";
import {
    computeBatchSessionProgress,
    deriveBatchStatus,
    formatBatchStatusLabel,
    getBatchOnlyStudentIdsForTeacher,
} from "../lib/batch-status.ts";

function makeSessions(counts) {
    const list = [];
    for (const [status, count] of Object.entries(counts)) {
        for (let i = 0; i < count; i++) {
            list.push({ status });
        }
    }
    return list;
}

test("excludes cancelled sessions when compensation sessions cover the course duration", () => {
    const sessions = makeSessions({
        completed: 21,
        cancelled: 2,
    });

    const progress = computeBatchSessionProgress(sessions, 21);
    assert.equal(progress.totalSessions, 21);
    assert.equal(progress.completedSessions, 21);
    assert.equal(progress.cancelledSessions, 2);
    assert.equal(progress.pendingSessions, 0);

    const status = deriveBatchStatus({
        currentStatus: "upcoming",
        sessions,
        courseDurationDays: 21,
    });
    assert.equal(status, "completed");
    assert.equal(formatBatchStatusLabel(status), "Course Completed");
});

test("keeps batch ongoing while a compensation or not_conducted session remains unfinished", () => {
    const awaitingCompensation = makeSessions({
        completed: 20,
        cancelled: 2,
        scheduled: 1,
    });

    assert.equal(
        deriveBatchStatus({
            currentStatus: "ongoing",
            sessions: awaitingCompensation,
            courseDurationDays: 21,
        }),
        "ongoing"
    );

    const withNotConducted = makeSessions({
        completed: 20,
        not_conducted: 1,
    });

    assert.equal(
        deriveBatchStatus({
            currentStatus: "ongoing",
            sessions: withNotConducted,
            courseDurationDays: 21,
        }),
        "ongoing"
    );
});

test("reopens a completed batch to ongoing if a new scheduled compensation session is added", () => {
    const sessions = makeSessions({
        completed: 21,
        scheduled: 1,
    });

    assert.equal(
        deriveBatchStatus({
            currentStatus: "completed",
            sessions,
            courseDurationDays: 21,
        }),
        "ongoing"
    );
});

test("keeps unstarted batches upcoming and preserves manual cancelled batch status", () => {
    const unstarted = makeSessions({ scheduled: 21 });
    assert.equal(
        deriveBatchStatus({ currentStatus: "upcoming", sessions: unstarted, courseDurationDays: 21 }),
        "upcoming"
    );

    const cancelledBatch = makeSessions({ completed: 5 });
    assert.equal(
        deriveBatchStatus({ currentStatus: "cancelled", sessions: cancelledBatch, courseDurationDays: 21 }),
        "cancelled"
    );
});

test("excludes batch-only students from 1:1 assigned list while keeping genuine 1:1 students", () => {
    const excluded = getBatchOnlyStudentIdsForTeacher({
        assignedStudentIds: ["batch-only-1", "batch-only-2", "hybrid-student", "one-on-one-student"],
        batchEnrolledStudentIdsForTeacher: ["batch-only-1", "batch-only-2", "hybrid-student"],
        activeScheduleStudentIdsForTeacher: ["one-on-one-student"],
        liveClassStudentIdsForTeacher: ["hybrid-student", "one-on-one-student"],
    });

    assert.deepEqual(Array.from(excluded).sort(), ["batch-only-1", "batch-only-2"]);
    assert.equal(excluded.has("hybrid-student"), false);
    assert.equal(excluded.has("one-on-one-student"), false);
});
