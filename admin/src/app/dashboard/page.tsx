import * as React from "react"
import { Activity, BriefcaseBusiness, UsersRound, CalendarCheck } from "lucide-react"
import { createDashboardClient, getAuthedProfile } from "@/lib/authz"
import Image from "next/image"

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { GeographicDistributionChart, UserDemographicsCharts } from "./reports/demographics/demographics-charts"
import { AnalyticsCharts } from "./reports/analytics/analytics-charts"
import { daysAgoIso, fetchAllRows, lastTwelveMonths, monthKey } from "@/lib/report-utils"

export default async function Page({
    searchParams,
}: {
    searchParams?: Promise<{ error?: string }>
}) {
    const { error: errorParam } = (await searchParams) ?? {}
    const accessDenied = errorParam === "forbidden" || errorParam === "unauthorized"
    // Prefer custom-auth session when enabled; fall back stays Guest/"there".
    const { user, profile } = await getAuthedProfile()
    const displayName = (
        (typeof profile?.name === "string" && profile.name) ||
        user?.email ||
        "there"
    ).split(" ")[0]

    // Authorize + data client after identity resolve so missing sessions redirect
    // via middleware/layout rather than throwing a raw 500 from requireAdmin.
    const supabase = await createDashboardClient()
    
    // Fetch real counts from Supabase
    const { count: userCount } = await supabase.from('profiles').select('*', { count: 'exact', head: true })
    const { count: opportunityCount } = await supabase.from('opportunities').select('*', { count: 'exact', head: true }).eq('status', 'active')
    const { count: visitCountResult } = await supabase.from('analytics_visits').select('*', { count: 'exact', head: true })
    
    // Fetch all analytics data for charts
    const visits = await fetchAllRows((from, to) =>
        supabase.from('analytics_visits').select('*').order('id').range(from, to)
    )

    // Process Analytics Data
    const visitsByTypeMap: Record<string, number> = {}
    const visitsByNameMap: Record<string, number> = {}

    visits?.forEach(visit => {
        // By Type
        let type = 'Unknown'
        switch (visit.entity_type) {
            case 'service': type = 'Service'; break;
            case 'product': type = 'Product'; break;
            case 'facility': type = 'Facility'; break;
            case 'lab': type = 'Lab'; break;
            default: type = visit.entity_type;
        }
        visitsByTypeMap[type] = (visitsByTypeMap[type] || 0) + 1

        // By Name
        const name = visit.entity_name || 'Unknown'
        visitsByNameMap[name] = (visitsByNameMap[name] || 0) + 1
    })

    const visitsByType = Object.entries(visitsByTypeMap).map(([name, count]) => ({ name, count }))
    
    const topEntities = Object.entries(visitsByNameMap)
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5)

    // Fallback if null
    const visitCount = visitCountResult || 0

    // Fetch profile data for charts
    const profiles = await fetchAllRows((from, to) =>
        supabase.from('profiles').select('*').order('id').range(from, to)
    )

    const weekAgo = daysAgoIso(7)
    const { count: newOpportunitiesThisWeek } = await supabase
        .from('opportunities')
        .select('*', { count: 'exact', head: true })
        .gte('created_at', weekAgo)

    // Process data for charts
    const roleCounts: Record<string, number> = {}
    const locationCounts: Record<string, number> = {}
    const growthData: Record<string, number> = {} // Key: Month-Year

    profiles?.forEach(profile => {
        // Role Stats
        const role = profile.role || 'Unknown'
        roleCounts[role] = (roleCounts[role] || 0) + 1

        // Location Stats - Parse "City, Province, Zip" or use as is if simple
        let location = 'Unknown'
        if (profile.address) {
            // Assuming format "City, Province, Zip" from mobile signup
            const parts = profile.address.split(',')
            if (parts.length >= 2) {
                location = parts[1].trim() // Province
            } else {
                location = profile.address // Fallback
            }
        } else if (profile.location) {
             // Fallback to location column if address is empty (legacy/admin created)
             if (typeof profile.location === 'string') {
                 location = profile.location
             } else if (typeof profile.location === 'object' && (profile.location as any)?.province) {
                 location = (profile.location as any).province
             }
        }
        locationCounts[location] = (locationCounts[location] || 0) + 1

        // Growth Stats (Created At)
        const key = monthKey(profile.created_at)
        if (key) growthData[key] = (growthData[key] || 0) + 1
    })

    // Format data for charts
    const rolesChartData = Object.entries(roleCounts).map(([name, count]) => ({
        name,
        count,
        fill: `var(--color-${name.toLowerCase().replace(/\s+/g, '-')})` 
    }))

    const locationChartData = Object.entries(locationCounts)
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 8) // Top 8 locations

    const months = lastTwelveMonths()
    const growthChartData = months.map(month => ({
        name: month.label,
        users: growthData[month.key] || 0
    }))

    const thisMonthUsers = growthData[months[11].key] || 0
    const lastMonthUsers = growthData[months[10].key] || 0
    const userTrendText = lastMonthUsers > 0
        ? `${thisMonthUsers >= lastMonthUsers ? "+" : ""}${Math.round(((thisMonthUsers - lastMonthUsers) / lastMonthUsers) * 100)}% new sign-ups vs last month`
        : `${thisMonthUsers} new this month`

    return (
    <>
        {accessDenied && (
            <div role="alert" className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-700/60 dark:bg-amber-900/20 dark:text-amber-100">
                You don&apos;t have permission to open that page. Ask a Super Admin to grant it on the Permissions page.
            </div>
        )}
        {/* Welcome banner */}
        <div className="rounded-3xl bg-gradient-to-r from-slate-800 via-orange-200/15 to-cyan-900 text-white shadow-[0_18px_40px_-12px_rgba(0,0,0,0.6),0_6px_14px_rgba(0,0,0,0.3)] dark:shadow-[0_18px_40px_-10px_rgba(0,0,0,0.85),0_6px_14px_rgba(0,0,0,0.55)] px-4 md:px-6 py-2 md:py-3 flex items-center justify-between">
            <div className="flex items-center gap-4">
                <div className="relative h-12 w-12 overflow-hidden rounded-full shadow-[0_6px_14px_-2px_rgba(0,0,0,0.6)]">
                    <Image
                        src="/user.jpg"
                        alt="Profile"
                        fill
                        className="object-cover"
                        priority
                    />
                </div>
                <div>
                    <div className="text-xl md:text-2xl font-bold tracking-tight leading-none">
                        <span className="italic text-orange-100">Welcome back,</span>{" "}
                        <span className="bg-gradient-to-r from-orange-300 to-emerald-300 bg-clip-text text-transparent">
                            {displayName}
                        </span>{" "}
                        <span aria-hidden className="inline-block origin-[70%_70%] animate-[wave_1.8s_ease-in-out_infinite]">👋</span>
                    </div>
                    <p className="mt-1 text-sm text-white/80 flex items-center gap-2 translate-y-[6px] md:translate-y-[8px]">
                        <CalendarCheck className="h-4 w-4 text-emerald-300" />
                        Review today’s key metrics and recent activity.
                    </p>
                </div>
            </div>
            <div className="hidden md:flex self-stretch items-end">
                <Image
                    src="/admin.png"
                    alt="Admin illustration"
                    width={224}
                    height={120}
                    className="block h-24 w-56 object-contain object-bottom animate-[adminDrift_4s_ease-in-out_infinite]"
                    priority
                />
            </div>
        </div>

        <div className="space-y-3">
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            <p className="col-span-full text-sm italic text-muted-foreground">
                Track user growth, understand role distribution, and see where users are most active across ELIDZ.
            </p>
            <Card className="gap-2 py-4 rounded-3xl border-0 bg-blue-50/90 shadow-[0_18px_40px_-12px_rgba(0,0,0,0.45),0_6px_14px_rgba(0,0,0,0.18)] dark:bg-blue-900/20 dark:shadow-[0_18px_40px_-10px_rgba(0,0,0,0.85),0_6px_14px_rgba(0,0,0,0.55)]">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Total Users</CardTitle>
                    <div className="inline-flex h-8 w-8 items-center justify-center rounded-3xl border-0 shadow-[0_6px_14px_-2px_rgba(0,0,0,0.45)] bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-200 dark:shadow-[0_6px_16px_-2px_rgba(0,0,0,0.85)]">
                        <UsersRound className="h-4 w-4" />
                    </div>
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold">{userCount || 0}</div>
                    <p className="text-xs text-muted-foreground">{userTrendText}</p>
                </CardContent>
            </Card>
            <Card className="gap-2 py-4 rounded-3xl border-0 bg-amber-50/90 shadow-[0_18px_40px_-12px_rgba(0,0,0,0.45),0_6px_14px_rgba(0,0,0,0.18)] dark:bg-amber-900/20 dark:shadow-[0_18px_40px_-10px_rgba(0,0,0,0.85),0_6px_14px_rgba(0,0,0,0.55)]">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Active Opportunities</CardTitle>
                    <div className="inline-flex h-8 w-8 items-center justify-center rounded-3xl border-0 shadow-[0_6px_14px_-2px_rgba(0,0,0,0.45)] bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-200 dark:shadow-[0_6px_16px_-2px_rgba(0,0,0,0.85)]">
                        <BriefcaseBusiness className="h-4 w-4" />
                    </div>
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold">{opportunityCount || 0}</div>
                    <p className="text-xs text-muted-foreground">+{newOpportunitiesThisWeek || 0} new this week</p>
                </CardContent>
            </Card>
            <Card className="gap-2 py-4 rounded-3xl border-0 bg-emerald-50/90 shadow-[0_18px_40px_-12px_rgba(0,0,0,0.45),0_6px_14px_rgba(0,0,0,0.18)] dark:bg-emerald-900/20 dark:shadow-[0_18px_40px_-10px_rgba(0,0,0,0.85),0_6px_14px_rgba(0,0,0,0.55)]">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Total Visits</CardTitle>
                    <div className="inline-flex h-8 w-8 items-center justify-center rounded-3xl border-0 shadow-[0_6px_14px_-2px_rgba(0,0,0,0.45)] bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-200 dark:shadow-[0_6px_16px_-2px_rgba(0,0,0,0.85)]">
                        <Activity className="h-4 w-4" />
                    </div>
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold">{visitCount}</div>
                    <p className="text-xs text-muted-foreground">Product & Service Views</p>
                </CardContent>
            </Card>
        </div>

        <div>
        <UserDemographicsCharts 
            roleData={rolesChartData} 
            locationData={locationChartData} 
            growthData={growthChartData}
            totalUsers={profiles?.length || 0}
            showGeographic={false}
        /></div>

        <div className="mt-3 sm:mt-4 grid gap-3 sm:gap-4 grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
            <GeographicDistributionChart locationData={locationChartData} className="md:col-span-2 lg:col-span-1" />
            <AnalyticsCharts 
                visitsByType={visitsByType}
                topEntities={topEntities}
            />
        </div>
        </div>
        <style>{`
            @keyframes wave {
                0%,
                60%,
                100% { transform: rotate(0deg); }
                10% { transform: rotate(14deg); }
                20% { transform: rotate(-8deg); }
                30% { transform: rotate(14deg); }
                40% { transform: rotate(-4deg); }
                50% { transform: rotate(10deg); }
            }
            @keyframes adminDrift {
                0%,
                100% { transform: translateX(0); }
                50% { transform: translateX(10px); }
            }
        `}</style>
    </>
    )
}
