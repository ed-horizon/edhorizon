import { Suspense } from "react";
import { getCachedProfile } from "@/lib/auth-cache";
import { getIstDateTimeParts } from "@/lib/utils";
import { getSuperAdminAnalytics } from "./actions";
import { getSuperAdminShiftReport } from "@/app/(dashboard)/staff-shifts/actions";
import {
    getLiveClasses,
    getAllCompletedClassLogs,
    getAllRequestsData,
    getStudentsWithClasses,
    getAllTeachers,
} from "@/app/(dashboard)/attendance/actions";
import DashboardLoading from "../loading";
import SuperAdminDashboardClient from "./SuperAdminDashboardClient";

export const dynamic = "force-dynamic";

async function SuperAdminDashboardLoader() {
    const { year, month } = getIstDateTimeParts();
    const selectedMonth = `${year}-${String(month).padStart(2, "0")}`;

    const [
        profile,
        analytics,
        fetchedClasses,
        fetchedCompleted,
        fetchedRequests,
        fetchedStudents,
        fetchedTeachers,
        shiftReportRes,
    ] = await Promise.all([
        getCachedProfile(),
        getSuperAdminAnalytics(),
        getLiveClasses(),
        getAllCompletedClassLogs(),
        getAllRequestsData(),
        getStudentsWithClasses(),
        getAllTeachers(),
        getSuperAdminShiftReport(selectedMonth),
    ]);

    const userName =
        profile?.full_name || profile?.email?.split("@")[0] || "Founder";

    return (
        <SuperAdminDashboardClient
            initialData={{
                analytics,
                classes: fetchedClasses || [],
                completedClasses: fetchedCompleted || [],
                rescheduleRequests: fetchedRequests?.rescheduleRequests || [],
                leaveRequests: fetchedRequests?.leaveRequests || [],
                students: fetchedStudents || [],
                teachers: fetchedTeachers || [],
                shiftReport: shiftReportRes?.success ? shiftReportRes : null,
                selectedMonth,
                userName,
            }}
        />
    );
}

export default function SuperAdminDashboard() {
    return (
        <Suspense fallback={<DashboardLoading />}>
            <SuperAdminDashboardLoader />
        </Suspense>
    );
}
