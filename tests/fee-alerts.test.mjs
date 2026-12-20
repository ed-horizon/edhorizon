import test from 'node:test';
import assert from 'node:assert/strict';
import { computeStudentFeeAlerts } from '../lib/utils.ts';

function makeClasses(count, subject, startDate, scheduleId) {
    const start = new Date(`${startDate}T10:00:00+05:30`);
    return Array.from({ length: count }, (_, idx) => {
        const d = new Date(start.getTime() + idx * 2 * 24 * 60 * 60 * 1000);
        return {
            status: 'completed',
            verification_status: 'verified',
            title: subject,
            schedule_id: scheduleId,
            scheduled_at: d.toISOString()
        };
    });
}

test('Fee Alerts: alerts when current monthly schedule reaches 12/12 even if previous month had fewer classes', () => {
    const octClasses = makeClasses(10, 'Maths', '2026-10-02', 'sch_oct');
    const novClasses = makeClasses(12, 'Maths', '2026-11-02', 'sch_nov');

    const student = {
        id: 'stu_1',
        monthly_fee: 4500,
        classes_per_month: 12,
        active_schedule: { id: 'sch_nov', title: 'Maths', start_date: '2026-11-01', end_date: '2026-11-30' },
        active_schedules: [{ id: 'sch_nov', title: 'Maths', start_date: '2026-11-01', end_date: '2026-11-30' }],
        classes: [...octClasses, ...novClasses],
        details: { subject_name_1: 'Maths', classes_per_month: 12, monthly_fee: 4500 }
    };

    const payments = [
        { student_id: 'stu_1', billing_month: 10, billing_year: 2026, receipt_date: '2026-10-01', created_at: '2026-10-01T08:00:00Z', subject_name: 'Maths' },
        { student_id: 'stu_1', billing_month: 11, billing_year: 2026, receipt_date: '2026-11-01', created_at: '2026-11-01T08:00:00Z', subject_name: 'Maths' }
    ];

    const alerts = computeStudentFeeAlerts(student, payments, [], new Date('2026-12-01T10:00:00+05:30'));
    assert.equal(alerts.length, 1);
    assert.equal(alerts[0].completed, 12);
    assert.equal(alerts[0].limit, 12);
    assert.equal(alerts[0].isLimitReached, true);
});

test('Fee Alerts: clears alert once renewal payment is recorded after reaching threshold', () => {
    const novClasses = makeClasses(12, 'Maths', '2026-11-02', 'sch_nov');
    const student = {
        id: 'stu_2',
        monthly_fee: 4500,
        classes_per_month: 12,
        active_schedule: { id: 'sch_nov', title: 'Maths', start_date: '2026-11-01', end_date: '2026-11-30' },
        active_schedules: [{ id: 'sch_nov', title: 'Maths', start_date: '2026-11-01', end_date: '2026-11-30' }],
        classes: novClasses,
        details: { subject_name_1: 'Maths', classes_per_month: 12, monthly_fee: 4500 }
    };

    // Paid at start of Nov -> should still alert at 12/12
    const initialPayments = [
        { student_id: 'stu_2', billing_month: 11, billing_year: 2026, receipt_date: '2026-11-01', created_at: '2026-11-01T08:00:00Z', subject_name: 'Maths' }
    ];
    assert.equal(computeStudentFeeAlerts(student, initialPayments, [], new Date('2026-11-28T10:00:00+05:30')).length, 1);

    // Renewal recorded on Nov 25 (even if billing_month left as 11 in modal) -> alert clears
    const renewedPayments = [
        ...initialPayments,
        { student_id: 'stu_2', billing_month: 11, billing_year: 2026, receipt_date: '2026-11-25', created_at: '2026-11-25T08:00:00Z', subject_name: 'Maths' }
    ];
    assert.equal(computeStudentFeeAlerts(student, renewedPayments, [], new Date('2026-11-28T10:00:00+05:30')).length, 0);
});

test('Fee Alerts: catches unrenewed previous-month completion on the 1st of a new month when no active schedule exists', () => {
    const novClasses = makeClasses(8, 'Science', '2026-11-03', null);
    const student = {
        id: 'stu_3',
        monthly_fee: 3500,
        classes_per_month: 8,
        active_schedule: null,
        active_schedules: [],
        classes: novClasses,
        details: { subject_name_1: 'Science', classes_per_month: 8, monthly_fee: 3500 }
    };

    const payments = [
        { student_id: 'stu_3', billing_month: 11, billing_year: 2026, receipt_date: '2026-11-01', created_at: '2026-11-01T08:00:00Z', subject_name: 'Science' }
    ];

    const alerts = computeStudentFeeAlerts(student, payments, [], new Date('2026-12-01T10:00:00+05:30'));
    assert.equal(alerts.length, 1);
    assert.equal(alerts[0].completed, 8);
    assert.equal(alerts[0].isLimitReached, true);
});

test('Fee Alerts: isolates subjects cleanly for multi-subject enrollments', () => {
    const mathsClasses = makeClasses(4, 'Maths', '2026-11-02', 'sch_m');
    const scienceClasses = makeClasses(2, 'Science', '2026-11-03', 'sch_s');

    const student = {
        id: 'stu_4',
        monthly_fee: 3500,
        classes_per_month: 4,
        active_schedules: [
            { id: 'sch_m', title: 'Maths', start_date: '2026-11-01', end_date: '2026-11-30' },
            { id: 'sch_s', title: 'Science', start_date: '2026-11-01', end_date: '2026-11-30' }
        ],
        classes: [...mathsClasses, ...scienceClasses],
        details: {
            subject_name_1: 'Maths',
            classes_per_month: 4,
            monthly_fee: 3500,
            subject_name_2: 'Science',
            classes_per_month_2: 4,
            monthly_fee_2: 3500
        }
    };

    const payments = [
        { student_id: 'stu_4', billing_month: 11, billing_year: 2026, receipt_date: '2026-11-01', created_at: '2026-11-01T08:00:00Z', subject_name: 'Maths' },
        { student_id: 'stu_4', billing_month: 11, billing_year: 2026, receipt_date: '2026-11-01', created_at: '2026-11-01T08:00:00Z', subject_name: 'Science' }
    ];

    const alerts = computeStudentFeeAlerts(student, payments, [], new Date('2026-11-28T10:00:00+05:30'));
    assert.equal(alerts.length, 1);
    assert.equal(alerts[0].name, 'Maths');
    assert.equal(alerts[0].completed, 4);
});

test('Fee Alerts: unpaid student with >= 1 completed class triggers limit-reached alert unless dismissed', () => {
    const classes = makeClasses(1, 'Maths', '2026-11-10', null);
    const student = {
        id: 'stu_5',
        monthly_fee: 4500,
        classes_per_month: 12,
        classes,
        details: { subject_name_1: 'Maths', classes_per_month: 12, monthly_fee: 4500 }
    };

    const alerts = computeStudentFeeAlerts(student, [], [], new Date('2026-11-15T10:00:00+05:30'));
    assert.equal(alerts.length, 1);
    assert.equal(alerts[0].isLimitReached, true);

    const afterDismiss = computeStudentFeeAlerts(student, [], [alerts[0].cycleKey], new Date('2026-11-15T10:00:00+05:30'));
    assert.equal(afterDismiss.length, 0);
});

test('Fee Alerts: still alerts for unrenewed previous month when a new empty next-month schedule was created early', () => {
    const novClasses = makeClasses(12, 'Maths', '2026-11-02', 'sch_nov');
    const student = {
        id: 'stu_6',
        monthly_fee: 4500,
        classes_per_month: 12,
        active_schedule: { id: 'sch_dec', title: 'Maths', start_date: '2026-12-01', end_date: '2026-12-31' },
        active_schedules: [{ id: 'sch_dec', title: 'Maths', start_date: '2026-12-01', end_date: '2026-12-31' }],
        classes: novClasses,
        details: { subject_name_1: 'Maths', classes_per_month: 12, monthly_fee: 4500 }
    };

    const payments = [
        { student_id: 'stu_6', billing_month: 11, billing_year: 2026, receipt_date: '2026-11-01', created_at: '2026-11-01T08:00:00Z', subject_name: 'Maths' }
    ];

    const alerts = computeStudentFeeAlerts(student, payments, [], new Date('2026-12-01T10:00:00+05:30'));
    assert.equal(alerts.length, 1);
    assert.equal(alerts[0].completed, 12);
    assert.equal(alerts[0].isLimitReached, true);
});

