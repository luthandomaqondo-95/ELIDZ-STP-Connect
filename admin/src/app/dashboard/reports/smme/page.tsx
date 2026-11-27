import { createAdminClient } from "@/lib/supabase/admin"
import { DashboardPageHeader } from "@/components/dashboard-page-header"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { BadgeCheck, Package, Store, Wrench } from "lucide-react"
import { SmmeCharts } from "./smme-charts"
import { countByMonth, fetchAllRows, lastTwelveMonths } from "@/lib/report-utils"

export default async function SmmeBusinessPage() {
    const adminDb = createAdminClient()

    const [smmeProfiles, servicesProducts] = await Promise.all([
        // SMMEs are profiles with role SME or SMME
        fetchAllRows((from, to) =>
            adminDb
                .from("profiles")
                .select("id, verification_status, created_at, role, organization")
                .in("role", ["SME", "SMME"])
                .order("id")
                .range(from, to)
        ),
        fetchAllRows((from, to) =>
            adminDb
                .from("smme_services_products")
                .select("id, type, category, status, created_at")
                .order("id")
                .range(from, to)
        ),
    ])

    const total = smmeProfiles?.length || 0
    const verified = smmeProfiles?.filter((p) => p.verification_status === "verified").length || 0
    const rejected = smmeProfiles?.filter((p) => p.verification_status === "rejected").length || 0
    const suspended = smmeProfiles?.filter((p) => p.verification_status === "suspended").length || 0
    // Anything not yet decided (pending, unverified, or no status) awaits review.
    const pending = total - verified - rejected - suspended
    const verificationRate = total > 0 ? Math.round((verified / total) * 100) : 0

    const services = servicesProducts?.filter((s) => s.type === "Service") || []
    const products = servicesProducts?.filter((s) => s.type === "Product") || []
    const totalListings = servicesProducts?.length || 0
    const activeListings = servicesProducts?.filter((s) => s.status === "active").length || 0

    // Verification breakdown for donut
    const verificationData = [
        { name: "Verified", value: verified },
        { name: "Pending", value: pending },
        { name: "Rejected", value: rejected },
        { name: "Suspended", value: suspended },
    ].filter((d) => d.value > 0)

    // Category breakdown (top 8)
    const categoryCounts: Record<string, number> = {}
    servicesProducts?.forEach((s) => {
        const cat = s.category || "Uncategorised"
        categoryCounts[cat] = (categoryCounts[cat] || 0) + 1
    })
    const categoryData = Object.entries(categoryCounts)
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 8)

    // Services vs Products split
    const listingTypeData = [
        { name: "Services", value: services.length },
        { name: "Products", value: products.length },
    ].filter((d) => d.value > 0)

    // Monthly SMME registration trend
    const monthlyRegistrations = countByMonth(smmeProfiles, (p) => p.created_at)
    const registrationTrend = lastTwelveMonths().map((m) => ({
        month: m.label,
        businesses: monthlyRegistrations[m.key] || 0,
    }))

    const base = "rounded-2xl border-0 bg-card shadow-card"
    const iconBox = "inline-flex h-8 w-8 items-center justify-center rounded-2xl"

    return (
        <div className="flex flex-1 flex-col gap-4 pt-0">
            <DashboardPageHeader title="SMME & Business Directory" description="Registered businesses, verification and listings." backHref="/dashboard/reports" />
            {/* KPI cards */}
            <div className="grid gap-3 grid-cols-2 md:grid-cols-4">
                <Card className={base}>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium text-slate-500 dark:text-slate-400">Registered Businesses</CardTitle>
                        <div className={`${iconBox} bg-navy-50 text-navy-700 dark:bg-white/5 dark:text-navy-200`}>
                            <Store className="h-4 w-4" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{total.toLocaleString()}</div>
                        <p className="text-xs text-muted-foreground">{verificationRate}% verification rate</p>
                    </CardContent>
                </Card>

                <Card className={base}>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium text-slate-500 dark:text-slate-400">Verified SMMEs</CardTitle>
                        <div className={`${iconBox} bg-navy-50 text-navy-700 dark:bg-white/5 dark:text-navy-200`}>
                            <BadgeCheck className="h-4 w-4" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{verified.toLocaleString()}</div>
                        <p className="text-xs text-muted-foreground">{pending} pending review</p>
                    </CardContent>
                </Card>

                <Card className={base}>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium text-slate-500 dark:text-slate-400">Total Listings</CardTitle>
                        <div className={`${iconBox} bg-navy-50 text-navy-700 dark:bg-white/5 dark:text-navy-200`}>
                            <Wrench className="h-4 w-4" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{totalListings.toLocaleString()}</div>
                        <p className="text-xs text-muted-foreground">Services & products</p>
                    </CardContent>
                </Card>

                <Card className={base}>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium text-slate-500 dark:text-slate-400">Active Listings</CardTitle>
                        <div className={`${iconBox} bg-navy-50 text-navy-700 dark:bg-white/5 dark:text-navy-200`}>
                            <Package className="h-4 w-4" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{activeListings.toLocaleString()}</div>
                        <p className="text-xs text-muted-foreground">
                            {services.length} services · {products.length} products
                        </p>
                    </CardContent>
                </Card>
            </div>

            <SmmeCharts
                verificationData={verificationData}
                categoryData={categoryData}
                listingTypeData={listingTypeData}
                registrationTrend={registrationTrend}
            />
        </div>
    )
}
