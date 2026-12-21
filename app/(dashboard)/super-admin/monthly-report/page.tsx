import { getIstDateTimeParts } from "@/lib/utils";
import { getMonthlyReportData } from "../actions";
import MonthlyReportClient from "./MonthlyReportClient";

export const dynamic = "force-dynamic";

const MONTH_SHORT = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

export default async function MonthlyReportPage() {
    const { year: istYear, month: istMonth } = getIstDateTimeParts();

    // Fetch past 6 months in parallel ONCE (reusing the current month for both reportData and history)
    const monthsToFetch = Array.from({ length: 6 }, (_, idx) => {
        const offset = 5 - idx;
        const targetDate = new Date(Date.UTC(istYear, istMonth - 1 - offset, 15));
        return {
            year: targetDate.getUTCFullYear(),
            month: targetDate.getUTCMonth() + 1,
            monthIdx: targetDate.getUTCMonth(),
        };
    });

    const reports = await Promise.all(
        monthsToFetch.map((m) => getMonthlyReportData(m.year, m.month))
    );

    const historyList = monthsToFetch.map((m, idx) => {
        const res = reports[idx];
        return {
            year: m.year,
            month: m.month,
            monthName: MONTH_SHORT[m.monthIdx],
            revenue: res?.revenueCollected || 0,
            expenses: res?.totalExpenses || 0,
            profit: res?.netProfit || 0,
            admissions: res?.admissionsCount || 0,
        };
    });

    const currentReport = reports[reports.length - 1] ?? null;

    return (
        <MonthlyReportClient
            initialData={{
                year: istYear,
                month: istMonth,
                reportData: currentReport?.success ? currentReport : null,
                historyList,
            }}
        />
    );
}
