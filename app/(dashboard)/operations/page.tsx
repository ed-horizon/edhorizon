import { Suspense } from "react";
import { getCachedProfile } from "@/lib/auth-cache";
import {
    getLiveClasses,
    getAllCompletedClassLogs,
    getStudentsWithClasses,
    getAllTeachers,
    getAllRequestsData,
} from "@/app/(dashboard)/attendance/actions";
import {
    getPendingPayments,
    getLastCompletedPayments,
} from "@/app/(dashboard)/payments/actions";
import { getLeads } from "@/app/(dashboard)/sales/actions";
import DashboardLoading from "../loading";
import OperationsDashboardClient from "./OperationsDashboardClient";

export const dynamic = "force-dynamic";

async function OperationsDashboardLoader() {
    const [
        profile,
        fetchedClasses,
        fetchedLeads,
        fetchedCompleted,
        fetchedStudents,
        fetchedTeachers,
        fetchedRequests,
        fetchedPayments,
        fetchedCompletedPayments,
    ] = await Promise.all([
        getCachedProfile(),
        getLiveClasses(),
        getLeads(true),
        getAllCompletedClassLogs(),
        getStudentsWithClasses(),
        getAllTeachers(),
        getAllRequestsData(),
        getPendingPayments(),
        getLastCompletedPayments(),
    ]);

    const completedList = fetchedCompleted || [];
    const completedByStudent = new Map<string, typeof completedList>();
    for (const c of completedList) {
        if (!c.student_id) continue;
        const list = completedByStudent.get(c.student_id);
        if (list) list.push(c);
        else completedByStudent.set(c.student_id, [c]);
    }

    const studentsWithCompletedClasses = (fetchedStudents || []).map((student) => ({
        ...student,
        classes: completedByStudent.get(student.id) || [],
    }));

    const userName =
        profile?.full_name || profile?.email?.split("@")[0] || "Operations";

    return (
        <OperationsDashboardClient
            initialData={{
                classes: fetchedClasses || [],
                leads: fetchedLeads || [],
                completedClasses: completedList,
                students: studentsWithCompletedClasses,
                teachers: fetchedTeachers || [],
                rescheduleRequests: fetchedRequests?.rescheduleRequests || [],
                leaveRequests: fetchedRequests?.leaveRequests || [],
                pendingPayments: fetchedPayments || [],
                completedPayments: fetchedCompletedPayments || [],
                userName,
            }}
        />
    );
}

export default function OperationsDashboard() {
    return (
        <Suspense fallback={<DashboardLoading />}>
            <OperationsDashboardLoader />
        </Suspense>
    );
}
