import test from 'node:test';
import assert from 'node:assert/strict';
import { compareRegisterNumbers, formatStudentIdAndMobile } from '../lib/utils.ts';

function sortStudents(students, direction) {
    return [...students].sort((a, b) =>
        compareRegisterNumbers(a.custom_student_id, b.custom_student_id, direction, a.full_name, b.full_name)
    );
}

test('Register number sorting: sorts edh200, edh201, edh202, edh99, edh1000 older-to-newer numerically', () => {
    const students = [
        { full_name: 'Zara', custom_student_id: formatStudentIdAndMobile('edh1000', '9999999991') },
        { full_name: 'Aarav', custom_student_id: formatStudentIdAndMobile('edh202', '9999999992') },
        { full_name: 'Maya', custom_student_id: formatStudentIdAndMobile('edh200', '9999999993') },
        { full_name: 'Kabir', custom_student_id: formatStudentIdAndMobile('EDH99', '9999999994') },
        { full_name: 'Riya', custom_student_id: formatStudentIdAndMobile('EDH 201', '9999999995') },
    ];

    const asc = sortStudents(students, 'asc').map(s => s.full_name);
    assert.deepEqual(asc, ['Kabir', 'Maya', 'Riya', 'Aarav', 'Zara']);

    const desc = sortStudents(students, 'desc').map(s => s.full_name);
    assert.deepEqual(desc, ['Zara', 'Aarav', 'Riya', 'Maya', 'Kabir']);
});

test('Register number sorting: places students without register numbers at the bottom alphabetically in both directions', () => {
    const students = [
        { full_name: 'Vikram', custom_student_id: formatStudentIdAndMobile('', '9999999991') },
        { full_name: 'Ananya', custom_student_id: null },
        { full_name: 'Neha', custom_student_id: 'edh201|9999999992' },
        { full_name: 'Bhanu', custom_student_id: 'edh200' },
    ];

    const asc = sortStudents(students, 'asc').map(s => s.full_name);
    assert.deepEqual(asc, ['Bhanu', 'Neha', 'Ananya', 'Vikram']);

    const desc = sortStudents(students, 'desc').map(s => s.full_name);
    assert.deepEqual(desc, ['Neha', 'Bhanu', 'Ananya', 'Vikram']);
});
