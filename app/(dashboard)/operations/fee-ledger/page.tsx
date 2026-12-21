import { getPendingPayments, getAllPayments } from "@/app/(dashboard)/payments/actions";
import { getStudentsWithClasses } from "@/app/(dashboard)/attendance/actions";
import FeeLedgerClient from "./FeeLedgerClient";

export const dynamic = "force-dynamic";

export default async function FeeLedgerPage() {
    const [pendingPayments, allPayments, students] = await Promise.all([
        getPendingPayments(),
        getAllPayments(),
        getStudentsWithClasses(),
    ]);

    return (
        <FeeLedgerClient
            initialData={{
                pendingPayments: pendingPayments || [],
                allPayments: allPayments || [],
                students: students || [],
            }}
        />
    );
}
