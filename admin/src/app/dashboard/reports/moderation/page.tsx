import { createAdminClient } from "@/lib/supabase/admin"
import { DashboardPageHeader } from "@/components/dashboard-page-header"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { CheckCircle2, Clock, Flag, ShieldAlert } from "lucide-react"
import { ModerationCharts } from "./moderation-charts"
import { fetchAllRows, lastTwelveMonths, monthKey } from "@/lib/report-utils"

export default async function ModerationSafetyPage() {
    const adminDb = createAdminClient()

    const reports = await fetchAllRows((from, to) =>
        adminDb.from("message_reports").select("id, status, reason, created_at").order("id").range(from, to)
    )

    const total = reports?.length || 0
    const pending = reports?.filter((r) => r.status === "pending").length || 0
    const reviewing = reports?.filter((r) => r.status === "reviewing").length || 0
    const resolved = reports?.filter((r) => r.status === "resolved").length || 0
    const dismissed = reports?.filter((r) => r.status === "dismissed").length || 0
    const resolutionRate =
        total > 0 ? Math.round(((resolved + dismissed) / total) * 100) : 0
    const actionRequired = pending + reviewing

    // Status breakdown for donut
    const statusData = [
        { name: "Pending", value: pending },
        { name: "Reviewing", value: reviewing },
        { name: "Resolved", value: resolved },
        { name: "Dismissed", value: dismissed },
    ].filter((d) => d.value > 0)

    // Reason breakdown
    const reasonCounts: Record<string, number> = {}
    reports?.forEach((r) => {
        const reason = r.reason || "Not specified"
        reasonCounts[reason] = (reasonCounts[reason] || 0) + 1
    })
    const reasonData = Object.entries(reasonCounts)
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 8)

    // Monthly trend
    const months = lastTwelveMonths()
    const monthlyReports: Record<string, number> = {}
    const monthlyResolved: Record<string, number> = {}
    reports?.forEach((r) => {
        const month = monthKey(r.created_at)
        if (!month) return
        monthlyReports[month] = (monthlyReports[month] || 0) + 1
        if (r.status === "resolved" || r.status === "dismissed") {
            monthlyResolved[month] = (monthlyResolved[month] || 0) + 1
        }
    })
    const trendData = months.map((m) => ({
        month: m.label,
        reported: monthlyReports[m.key] || 0,
        resolved: monthlyResolved[m.key] || 0,
    }))

    const base = "rounded-2xl border-0 bg-card shadow-card"
    const iconBox = "inline-flex h-8 w-8 items-center justify-center rounded-2xl"

    return (
        <div className="flex flex-1 flex-col gap-4 pt-0">
            <DashboardPageHeader title="Moderation & Safety" description="Reported messages, their status and the most common reasons." backHref="/dashboard/reports" />
            {/* KPI cards */}
            <div className="grid gap-3 grid-cols-2 md:grid-cols-4">
                <Card className={base}>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium text-slate-500 dark:text-slate-400">Total Reports</CardTitle>
                        <div className={`${iconBox} bg-navy-50 text-navy-700 dark:bg-white/5 dark:text-navy-200`}>
                            <Flag className="h-4 w-4" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{total.toLocaleString()}</div>
                        <p className="text-xs text-muted-foreground">All time message reports</p>
                    </CardContent>
                </Card>

                <Card className={base}>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium text-slate-500 dark:text-slate-400">Action Required</CardTitle>
                        <div className={`${iconBox} bg-navy-50 text-navy-700 dark:bg-white/5 dark:text-navy-200`}>
                            <ShieldAlert className="h-4 w-4" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{actionRequired.toLocaleString()}</div>
                        <p className="text-xs text-muted-foreground">{pending} pending · {reviewing} under review</p>
                    </CardContent>
                </Card>

                <Card className={base}>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium text-slate-500 dark:text-slate-400">Resolution Rate</CardTitle>
                        <div className={`${iconBox} bg-navy-50 text-navy-700 dark:bg-white/5 dark:text-navy-200`}>
                            <CheckCircle2 className="h-4 w-4" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{resolutionRate}%</div>
                        <p className="text-xs text-muted-foreground">{resolved + dismissed} resolved or dismissed</p>
                    </CardContent>
                </Card>

                <Card className={base}>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium text-slate-500 dark:text-slate-400">Under Review</CardTitle>
                        <div className={`${iconBox} bg-navy-50 text-navy-700 dark:bg-white/5 dark:text-navy-200`}>
                            <Clock className="h-4 w-4" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{reviewing.toLocaleString()}</div>
                        <p className="text-xs text-muted-foreground">Currently being reviewed</p>
                    </CardContent>
                </Card>
            </div>

            <ModerationCharts
                statusData={statusData}
                reasonData={reasonData}
                trendData={trendData}
            />
        </div>
    )
}
