import test from "node:test";
import assert from "node:assert/strict";
import {
    getAllocatedTeacherIds,
    isTeacherAllocatedToStudent,
    isPrimaryAllocatedTeacher,
    getSubjectsForAllocatedTeacher,
} from "../lib/tutor-allocation.ts";

test("single-subject allocation allows only the allocated tutor (Aaradhya -> Hema, rejects Krishnadevi)", () => {
    const aaradhya = {
        assigned_teacher_id: "hema-id",
        subject_name_1: "Tamil",
        assigned_teacher_id_2: null,
        subject_name_2: null,
    };

    assert.deepEqual(getAllocatedTeacherIds(aaradhya), ["hema-id"]);
    assert.equal(isTeacherAllocatedToStudent(aaradhya, "hema-id"), true);
    assert.equal(isPrimaryAllocatedTeacher(aaradhya, "hema-id"), true);
    assert.equal(isTeacherAllocatedToStudent(aaradhya, "krishnadevi-id"), false);
    assert.equal(isPrimaryAllocatedTeacher(aaradhya, "krishnadevi-id"), false);
    assert.deepEqual(getSubjectsForAllocatedTeacher(aaradhya, "hema-id"), ["Tamil"]);
    assert.deepEqual(getSubjectsForAllocatedTeacher(aaradhya, "krishnadevi-id"), []);
});

test("multi-subject allocation allows all allocated subject tutors and maps their subjects cleanly", () => {
    const inika = {
        assigned_teacher_id: "anusha-id",
        subject_name_1: "Kannada",
        assigned_teacher_id_2: "krishnadevi-id",
        subject_name_2: "Maths",
        assigned_teacher_id_3: "anusha-id",
        subject_name_3: "Kannada",
        assigned_teacher_id_4: null,
        subject_name_4: null,
    };

    assert.deepEqual(getAllocatedTeacherIds(inika), ["anusha-id", "krishnadevi-id"]);
    assert.equal(isTeacherAllocatedToStudent(inika, "anusha-id"), true);
    assert.equal(isTeacherAllocatedToStudent(inika, "krishnadevi-id"), true);
    assert.equal(isTeacherAllocatedToStudent(inika, "hema-id"), false);
    assert.equal(isPrimaryAllocatedTeacher(inika, "anusha-id"), true);
    assert.equal(isPrimaryAllocatedTeacher(inika, "krishnadevi-id"), false);
    assert.deepEqual(getSubjectsForAllocatedTeacher(inika, "krishnadevi-id"), ["Maths"]);
    assert.deepEqual(getSubjectsForAllocatedTeacher(inika, "anusha-id"), ["Kannada"]);
});

test("unassigned student allows no tutor until allocated", () => {
    assert.deepEqual(getAllocatedTeacherIds(null), []);
    assert.equal(isTeacherAllocatedToStudent({}, "hema-id"), false);
    assert.equal(isTeacherAllocatedToStudent({ assigned_teacher_id: "" }, ""), false);
});
