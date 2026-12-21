import { getCachedProfile } from "@/lib/auth-cache";
import { getLeads, getSalesAgents } from "./actions";
import { getAllTeachers } from "@/app/(dashboard)/attendance/actions";
import SalesDashboardClient from "./SalesDashboardClient";

export const dynamic = "force-dynamic";

export default async function SalesDashboard() {
    const profile = await getCachedProfile();
    const userRole = profile?.role || "sales";
    const userName = profile?.full_name || profile?.email?.split("@")[0] || "Sales";
    const isHeadView = ["sales_head", "admin", "super_admin"].includes(userRole);

    const [fetchedLeads, fetchedAgents, fetchedTeachers] = await Promise.all([
        getLeads(isHeadView),
        getSalesAgents(),
        getAllTeachers(),
    ]);

    return (
        <SalesDashboardClient
            initialData={{
                leads: fetchedLeads || [],
                agents: fetchedAgents || [],
                teachers: fetchedTeachers || [],
                userName,
                userRole,
                isHeadView,
            }}
        />
    );
}
