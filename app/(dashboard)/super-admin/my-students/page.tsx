import {
    getPrivateTutors,
    getPrivateStudents,
    getPrivateStudentsWithClasses,
    getPrivateSchedules,
    getPrivateClassLogs,
    getPrivateRequests,
    getPrivatePayments,
} from "./actions";
import PrivateStudentsDashboardClient from "./MyStudentsClient";

export const dynamic = "force-dynamic";

export default async function PrivateStudentsDashboard() {
    const [
        tutors,
        students,
        studentsWithClasses,
        schedules,
        classLogs,
        requests,
        payments,
    ] = await Promise.all([
        getPrivateTutors(),
        getPrivateStudents(),
        getPrivateStudentsWithClasses(),
        getPrivateSchedules(),
        getPrivateClassLogs(),
        getPrivateRequests(),
        getPrivatePayments(),
    ]);

    return (
        <PrivateStudentsDashboardClient
            initialData={{
                tutors: tutors || [],
                students: students || [],
                studentsWithClasses: studentsWithClasses || [],
                schedules: schedules || [],
                classLogs: classLogs || [],
                rescheduleRequests: requests?.rescheduleRequests || [],
                leaveRequests: requests?.leaveRequests || [],
                payments: payments || [],
            }}
        />
    );
}
