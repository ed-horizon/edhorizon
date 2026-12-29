import test from 'node:test';
import assert from 'node:assert/strict';
import { computeStudentFeeAlerts, doesPaymentMatchSubject, getStudentEnrolledSubjects } from '../lib/utils.ts';

function makeClasses(count, subject, startDate, scheduleId, stepDays = 2) {
    const start = new Date(`${startDate}T10:00:00+05:30`);
    return Array.from({ length: count }, (_, idx) => {
        const d = new Date(start.getTime() + idx * stepDays * 24 * 60 * 60 * 1000);
        return {
            status: 'completed',
            verification_status: 'verified',
            title: subject,
            schedule_id: scheduleId,
            scheduled_at: d.toISOString(),
        };
    });
}

test('Fee Alerts: alerts when current cycle reaches 12/12 even if previous cycle had fewer classes', () => {
    const octClasses = makeClasses(10, 'Maths', '2026-10-02', 'sch_oct');
    const novClasses = makeClasses(12, 'Maths', '2026-11-02', 'sch_nov');

    const student = {
        id: 'stu_1',
        monthly_fee: 4500,
        classes_per_month: 12,
        active_schedule: { id: 'sch_nov', title: 'Maths', start_date: '2026-11-01', end_date: '2026-11-30' },
        active_schedules: [{ id: 'sch_nov', title: 'Maths', start_date: '2026-11-01', end_date: '2026-11-30' }],
        classes: [...octClasses, ...novClasses],
        details: { subject_name_1: 'Maths', classes_per_month: 12, monthly_fee: 4500 },
    };

    const payments = [
        { student_id: 'stu_1', billing_month: 10, billing_year: 2026, receipt_date: '2026-10-01', created_at: '2026-10-01T08:00:00Z', subject_name: 'Maths' },
        { student_id: 'stu_1', billing_month: 11, billing_year: 2026, receipt_date: '2026-11-01', created_at: '2026-11-01T08:00:00Z', subject_name: 'Maths' },
    ];

    const alerts = computeStudentFeeAlerts(student, payments, [], new Date('2026-12-01T10:00:00+05:30'));
    assert.equal(alerts.length, 1);
    assert.equal(alerts[0].completed, 12);
    assert.equal(alerts[0].limit, 12);
    assert.equal(alerts[0].isLimitReached, true);
    assert.equal(alerts[0].anchorDate, '2026-11-01');
});

test('Fee Alerts: clears alert once renewal payment is recorded before (limit - 1)th class (AADITH ARUN / ABHIGNA cases)', () => {
    const decClasses = makeClasses(12, 'Tamil', '2026-12-02', 'sch_old');
    const student = {
        id: 'stu_aadith',
        monthly_fee: 2500,
        classes_per_month: 12,
        active_schedule: { id: 'sch_new', title: 'Tamil', start_date: '2026-12-30', end_date: '2027-01-28' },
        active_schedules: [{ id: 'sch_new', title: 'Tamil', start_date: '2026-12-30', end_date: '2027-01-28' }],
        classes: decClasses,
        details: { subject_name_1: 'Tamil', classes_per_month: 12, monthly_fee: 2500 },
    };

    // Only initial Dec 2 payment -> alerts at 12/12
    const initialPayments = [
        { student_id: 'stu_aadith', billing_month: 12, billing_year: 2026, receipt_date: '2026-12-02', created_at: '2026-12-02T08:00:00Z', subject_name: 'Tamil' },
    ];
    assert.equal(computeStudentFeeAlerts(student, initialPayments, [], new Date('2026-12-29T10:00:00+05:30')).length, 1);

    // Renewal recorded on Dec 23 (same billing month 12/2026, before the 11th class) -> alert clears immediately
    const renewedPayments = [
        ...initialPayments,
        { student_id: 'stu_aadith', billing_month: 12, billing_year: 2026, receipt_date: '2026-12-23', created_at: '2026-12-23T08:00:00Z', subject_name: 'Tamil ' },
    ];
    assert.equal(computeStudentFeeAlerts(student, renewedPayments, [], new Date('2026-12-29T10:00:00+05:30')).length, 0);
});

test('Fee Alerts: catches overdue students whose classes span past schedule end_date or across multiple months (DEEPAK / SENDHAN / DHIYA cases)', () => {
    const classes = [
        ...makeClasses(10, 'Hindi', '2026-11-30', 'sch_deepak', 2),
        ...makeClasses(1, 'Hindi', '2026-12-28', null, 1),
    ];
    const student = {
        id: 'stu_deepak',
        monthly_fee: 2500,
        classes_per_month: 12,
        active_schedule: { id: 'sch_deepak', title: 'Hindi', start_date: '2026-11-27', end_date: '2026-12-27' },
        active_schedules: [{ id: 'sch_deepak', title: 'Hindi', start_date: '2026-11-27', end_date: '2026-12-27' }],
        classes,
        details: { subject_name_1: 'Hindi', classes_per_month: 12, monthly_fee: 2500 },
    };

    const payments = [
        { student_id: 'stu_deepak', billing_month: 11, billing_year: 2026, receipt_date: '2026-11-27', created_at: '2026-11-27T08:00:00Z', subject_name: 'Hindi' },
    ];

    const alerts = computeStudentFeeAlerts(student, payments, [], new Date('2026-12-29T10:00:00+05:30'));
    assert.equal(alerts.length, 1);
    assert.equal(alerts[0].completed, 11);
    assert.equal(alerts[0].limit, 12);
    assert.equal(alerts[0].isNearLimit, true);
});

test('Fee Alerts: unpaid student below limit (4/20) does NOT falsely alert as Completed all classes', () => {
    const earlyClasses = makeClasses(4, 'Maths Science English Hindi Social Science', '2026-12-22', 'sch_aradhya', 1);
    const student = {
        id: 'stu_aradhya',
        monthly_fee: 8500,
        classes_per_month: 20,
        classes: earlyClasses,
        details: { subject_name_1: 'Maths Science English Hindi Social Science', classes_per_month: 20, monthly_fee: 8500 },
    };

    assert.equal(computeStudentFeeAlerts(student, [], [], new Date('2026-12-29T10:00:00+05:30')).length, 0);

    // Once reaching 19/20 (near limit) -> alerts as Near Limit
    const nearClasses = makeClasses(19, 'Maths Science English Hindi Social Science', '2026-12-01', 'sch_aradhya', 1);
    const nearAlerts = computeStudentFeeAlerts({ ...student, classes: nearClasses }, [], [], new Date('2026-12-29T10:00:00+05:30'));
    assert.equal(nearAlerts.length, 1);
    assert.equal(nearAlerts[0].isNearLimit, true);

    // Once reaching 20/20 -> alerts as Limit Reached unless dismissed
    const fullClasses = makeClasses(20, 'Maths Science English Hindi Social Science', '2026-12-01', 'sch_aradhya', 1);
    const fullAlerts = computeStudentFeeAlerts({ ...student, classes: fullClasses }, [], [], new Date('2026-12-29T10:00:00+05:30'));
    assert.equal(fullAlerts.length, 1);
    assert.equal(fullAlerts[0].isLimitReached, true);
    assert.equal(computeStudentFeeAlerts({ ...student, classes: fullClasses }, [], [fullAlerts[0].cycleKey], new Date('2026-12-29T10:00:00+05:30')).length, 0);
});

test('Fee Alerts: single-subject student does not count classes explicitly titled for a different subject (AARADHYA KATTARI)', () => {
    const classes = [
        ...makeClasses(6, 'Tamil', '2026-11-16', 'sch_tamil', 3),
        ...makeClasses(10, 'Mathematics', '2026-11-02', 'sch_other', 2),
    ];
    const student = {
        id: 'stu_kattari',
        monthly_fee: 2500,
        classes_per_month: 12,
        active_schedule: { id: 'sch_tamil', title: 'Tamil', start_date: '2026-11-16', end_date: '2026-12-16' },
        active_schedules: [{ id: 'sch_tamil', title: 'Tamil', start_date: '2026-11-16', end_date: '2026-12-16' }],
        classes,
        details: { subject_name_1: 'Tamil', classes_per_month: 12, monthly_fee: 2500 },
    };

    const payments = [
        { student_id: 'stu_kattari', billing_month: 11, billing_year: 2026, receipt_date: '2026-11-16', created_at: '2026-11-16T08:00:00Z', subject_name: 'Tamil' },
    ];

    assert.equal(computeStudentFeeAlerts(student, payments, [], new Date('2026-12-29T10:00:00+05:30')).length, 0);
});

test('Fee Alerts: isolates multi-subject students and supports combined multi-subject receipts', () => {
    const mathsClasses = makeClasses(4, 'Maths', '2026-11-02', 'sch_m');
    const hindiClasses = makeClasses(8, 'Hindi', '2026-11-02', 'sch_h');

    const student = {
        id: 'stu_multi',
        monthly_fee: 1600,
        classes_per_month: 4,
        active_schedules: [
            { id: 'sch_m', title: 'Mathematics', start_date: '2026-11-01', end_date: '2026-11-30' },
            { id: 'sch_h', title: 'Hindi', start_date: '2026-11-01', end_date: '2026-11-30' },
        ],
        classes: [...mathsClasses, ...hindiClasses],
        details: {
            subject_name_1: 'Maths',
            classes_per_month: 4,
            monthly_fee: 1600,
            subject_name_2: 'Hindi',
            classes_per_month_2: 8,
            monthly_fee_2: 3000,
        },
    };

    const enrolled = getStudentEnrolledSubjects(student);
    assert.equal(enrolled.length, 2);

    // Combined receipt recorded on Nov 25 clears both Maths and Hindi
    const combinedPayment = {
        student_id: 'stu_multi',
        billing_month: 11,
        billing_year: 2026,
        receipt_date: '2026-11-25',
        created_at: '2026-11-25T08:00:00Z',
        subject_name: 'Maths, Hindi',
    };
    assert.equal(doesPaymentMatchSubject(combinedPayment, 'Maths', 2), true);
    assert.equal(doesPaymentMatchSubject(combinedPayment, 'Hindi', 2), true);
    assert.equal(doesPaymentMatchSubject(combinedPayment, 'Kannada', 2), false);

    assert.equal(computeStudentFeeAlerts(student, [combinedPayment], [], new Date('2026-12-01T10:00:00+05:30')).length, 0);

    // Individual payment on Nov 1 for Maths only leaves Hindi alerting
    const separateInitial = [
        { student_id: 'stu_multi', billing_month: 11, billing_year: 2026, receipt_date: '2026-11-01', created_at: '2026-11-01T08:00:00Z', subject_name: 'Maths' },
        { student_id: 'stu_multi', billing_month: 11, billing_year: 2026, receipt_date: '2026-11-25', created_at: '2026-11-25T08:00:00Z', subject_name: 'Maths' },
        { student_id: 'stu_multi', billing_month: 11, billing_year: 2026, receipt_date: '2026-11-01', created_at: '2026-11-01T08:00:00Z', subject_name: 'Hindi' },
    ];
    const alerts = computeStudentFeeAlerts(student, separateInitial, [], new Date('2026-12-01T10:00:00+05:30'));
    assert.equal(alerts.length, 1);
    assert.equal(alerts[0].name, 'Hindi');
    assert.equal(alerts[0].completed, 8);
});

test('Fee Alerts: groups consecutive prepaid receipts with zero classes between them and surfaces pending UPI count', () => {
    const classes = makeClasses(12, 'Kannada', '2026-12-02', 'sch_kan', 2);
    const student = {
        id: 'stu_prepaid',
        monthly_fee: 3000,
        classes_per_month: 12,
        classes,
        details: { subject_name_1: 'Kannada', classes_per_month: 12, monthly_fee: 3000 },
    };

    // Two payments on Dec 1 & Dec 1 with 0 classes between them => 24-class prepaid block
    const prepaid = [
        { student_id: 'stu_prepaid', billing_month: 12, billing_year: 2026, receipt_date: '2026-12-01', created_at: '2026-12-01T08:00:00Z', subject_name: 'Kannada' },
        { student_id: 'stu_prepaid', billing_month: 12, billing_year: 2026, receipt_date: '2026-12-01', created_at: '2026-12-01T09:00:00Z', subject_name: 'Kannada' },
    ];
    assert.equal(computeStudentFeeAlerts(student, prepaid, [], new Date('2026-12-29T10:00:00+05:30')).length, 0);

    // Single completed payment + pending UPI submission surfaces pendingPaymentCount = 1
    const singlePaid = [prepaid[0]];
    const pending = [
        { student_id: 'stu_prepaid', billing_month: 12, billing_year: 2026, receipt_date: '2026-12-28', created_at: '2026-12-28T08:00:00Z', subject_name: 'Kannada', status: 'pending' },
    ];
    const alerts = computeStudentFeeAlerts(student, singlePaid, [], new Date('2026-12-29T10:00:00+05:30'), pending);
    assert.equal(alerts.length, 1);
    assert.equal(alerts[0].pendingPaymentCount, 1);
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
        details: { subject_name_1: 'Maths', classes_per_month: 12, monthly_fee: 4500 },
    };

    const payments = [
        { student_id: 'stu_6', billing_month: 11, billing_year: 2026, receipt_date: '2026-11-01', created_at: '2026-11-01T08:00:00Z', subject_name: 'Maths' },
    ];

    const alerts = computeStudentFeeAlerts(student, payments, [], new Date('2026-12-01T10:00:00+05:30'));
    assert.equal(alerts.length, 1);
    assert.equal(alerts[0].completed, 12);
    assert.equal(alerts[0].isLimitReached, true);
});
