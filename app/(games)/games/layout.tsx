import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Fredoka, Plus_Jakarta_Sans } from "next/font/google";
import { ArrowLeft, Lock } from "lucide-react";
import { getGamesViewer } from "@/lib/games/access";
import { ROLE_REDIRECTS } from "@/lib/constants";
import "./games.css";

const fredoka = Fredoka({
    subsets: ["latin"],
    weight: ["500", "600", "700"],
    variable: "--font-games-display",
});

const jakarta = Plus_Jakarta_Sans({
    subsets: ["latin"],
    weight: ["400", "500", "600", "700", "800"],
    variable: "--font-games-body",
});

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
    title: "Games · EdHorizon",
    description: "Interactive, reusable classroom learning games for teachers and kids.",
};

export default async function GamesModuleLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const viewer = await getGamesViewer();
    if (!viewer) {
        redirect("/login");
    }

    const homeHref =
        ROLE_REDIRECTS[viewer.role as keyof typeof ROLE_REDIRECTS] || "/";

    return (
        <div
            className={`games-canvas ${fredoka.variable} ${jakarta.variable} font-[var(--font-games-body)] selection:bg-[#f27449]/20`}
        >
            <div className="mx-auto max-w-[1380px] px-4 py-5 sm:px-6 sm:py-7 lg:px-8">
                {!viewer.hasGamesAccess ? (
                    <div className="mx-auto mt-20 max-w-md rounded-[2.25rem] games-glass-strong p-9 text-center">
                        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full games-orb text-white">
                            <Lock className="h-7 w-7" />
                        </div>
                        <h2 className="text-2xl font-semibold tracking-tight text-zinc-900">
                            Games Access Not Enabled Yet
                        </h2>
                        <p className="mt-2.5 text-sm leading-relaxed text-zinc-500">
                            {viewer.isTeacher
                                ? "Ask an EdHorizon Admin to enable the Games studio for your teacher account."
                                : "Your teacher hasn't enabled Learning Games for your account yet."}
                        </p>
                        <Link
                            href={homeHref}
                            className="mt-7 inline-flex items-center gap-2 rounded-full bg-zinc-900 px-6 py-3 text-sm font-semibold text-white hover:bg-zinc-800 transition"
                        >
                            <ArrowLeft className="h-4 w-4" />
                            Return to Dashboard
                        </Link>
                    </div>
                ) : (
                    children
                )}
            </div>
        </div>
    );
}
