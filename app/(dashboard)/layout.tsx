import Sidebar from "@/components/shared/Sidebar";
import { MobileNav } from "@/components/shared/MobileNav";
import { redirect } from "next/navigation";
import { getCachedProfile, getCachedUser } from "@/lib/auth-cache";
import { getGamesViewer } from "@/lib/games/access";
import { getCurrentShiftStatus } from "@/app/(dashboard)/staff-shifts/actions";

const STAFF_SHIFT_ROLES = new Set(["operations", "sales", "hr", "admin"]);

export default async function DashboardLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const user = await getCachedUser();

    if (!user) {
        redirect("/login");
    }

    const profile = await getCachedProfile();
    const role = profile?.role || "student";
    const fullName = profile?.full_name || user.email?.split("@")[0] || "";

    const [gamesViewer, initialShift] = await Promise.all([
        getGamesViewer(),
        STAFF_SHIFT_ROLES.has(role) ? getCurrentShiftStatus() : Promise.resolve(null),
    ]);

    const gamesEnabled = Boolean(gamesViewer?.hasGamesAccess);
    const initialUser = {
        id: user.id,
        email: user.email || "",
        role,
        fullName,
    };

    return (
        <div className="flex h-screen bg-background overflow-hidden">
            <Sidebar
                gamesEnabled={gamesEnabled}
                initialUser={initialUser}
                initialShift={initialShift ?? undefined}
            />
            <div className="flex-1 flex flex-col relative">
                {/* Mobile Header */}
                <header className="md:hidden flex h-16 items-center justify-between border-b bg-card px-4 shadow-sm">
                    <div className="flex items-center gap-3">
                        <MobileNav
                            gamesEnabled={gamesEnabled}
                            initialUser={initialUser}
                            initialShift={initialShift ?? undefined}
                        />
                        <span className="font-serif font-bold text-xl text-indigo-900 dark:text-indigo-100 italic font-black uppercase tracking-tighter">EdHorizon</span>
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-4 md:p-10 lg:p-12">
                    <div className="mx-auto max-w-7xl animate-in fade-in slide-in-from-bottom-4 duration-700">
                        {children}
                    </div>
                </main>
            </div>
        </div>
    );
}
