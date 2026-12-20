export default function DashboardLoading() {
    return (
        <div className="space-y-8 max-w-[1600px] mx-auto animate-pulse">
            {/* Header skeleton */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-2.5">
                    <div className="h-5 w-36 rounded-full bg-muted/80" />
                    <div className="h-9 w-72 rounded-xl bg-muted" />
                    <div className="h-4 w-96 max-w-full rounded-lg bg-muted/70" />
                </div>
                <div className="flex items-center gap-3">
                    <div className="h-10 w-32 rounded-xl bg-muted/80" />
                    <div className="h-10 w-10 rounded-xl bg-muted/80" />
                </div>
            </div>

            {/* KPI cards skeleton */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {Array.from({ length: 4 }).map((_, i) => (
                    <div
                        key={i}
                        className="rounded-2xl border border-border/40 bg-card p-6 space-y-4 shadow-sm"
                    >
                        <div className="flex items-center justify-between">
                            <div className="h-3.5 w-24 rounded bg-muted" />
                            <div className="h-8 w-8 rounded-lg bg-muted/80" />
                        </div>
                        <div className="h-8 w-20 rounded-lg bg-muted" />
                        <div className="h-3 w-32 rounded bg-muted/70" />
                    </div>
                ))}
            </div>

            {/* Main content panels skeleton */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 rounded-2xl border border-border/40 bg-card p-6 space-y-4 shadow-sm">
                    <div className="h-5 w-48 rounded bg-muted" />
                    <div className="space-y-3 pt-2">
                        {Array.from({ length: 5 }).map((_, i) => (
                            <div key={i} className="h-12 w-full rounded-xl bg-muted/60" />
                        ))}
                    </div>
                </div>
                <div className="rounded-2xl border border-border/40 bg-card p-6 space-y-4 shadow-sm">
                    <div className="h-5 w-36 rounded bg-muted" />
                    <div className="space-y-3 pt-2">
                        {Array.from({ length: 4 }).map((_, i) => (
                            <div key={i} className="h-16 w-full rounded-xl bg-muted/60" />
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}
