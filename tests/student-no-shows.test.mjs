import test from 'node:test';
import assert from 'node:assert/strict';
import { countVerifiedStudentNoShowsByTeacher } from '../lib/student-no-shows.ts';

test('counts only verified completed classes with absent student attendance', () => {
    const classes = [
        // Should count (array shape)
        { id: 'c1', teacher_id: 't1', status: 'completed', verification_status: 'verified', student_attendance: [{ status: 'absent' }] },
        // Should count (single object shape)
        { id: 'c2', teacher_id: 't1', status: 'completed', verification_status: 'verified', student_attendance: { status: 'absent' } },
        // Should count for t2
        { id: 'c3', teacher_id: 't2', status: 'completed', verification_status: 'verified', student_attendance: [{ status: 'absent' }] },
        // Duplicate class ID must only count once
        { id: 'c1', teacher_id: 't1', status: 'completed', verification_status: 'verified', student_attendance: [{ status: 'absent' }] },
        // Excluded: pending verification
        { id: 'c4', teacher_id: 't1', status: 'completed', verification_status: 'pending', student_attendance: [{ status: 'absent' }] },
        // Excluded: null verification
        { id: 'c5', teacher_id: 't1', status: 'completed', verification_status: null, student_attendance: [{ status: 'absent' }] },
        // Excluded: rejected verification
        { id: 'c6', teacher_id: 't1', status: 'completed', verification_status: 'rejected', student_attendance: [{ status: 'absent' }] },
        // Excluded: present attendance
        { id: 'c7', teacher_id: 't1', status: 'completed', verification_status: 'verified', student_attendance: [{ status: 'present' }] },
        // Excluded: cancelled class
        { id: 'c8', teacher_id: 't2', status: 'cancelled', verification_status: 'verified', student_attendance: [{ status: 'absent' }] },
        // Excluded: missing teacher_id
        { id: 'c9', teacher_id: null, status: 'completed', verification_status: 'verified', student_attendance: [{ status: 'absent' }] },
    ];

    const counts = countVerifiedStudentNoShowsByTeacher(classes);
    assert.deepEqual(counts, { t1: 2, t2: 1 });
});

test('returns empty object for empty or null input', () => {
    assert.deepEqual(countVerifiedStudentNoShowsByTeacher([]), {});
    assert.deepEqual(countVerifiedStudentNoShowsByTeacher(null), {});
    assert.deepEqual(countVerifiedStudentNoShowsByTeacher(undefined), {});
});
