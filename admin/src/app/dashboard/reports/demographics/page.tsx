import { createDashboardClient } from "@/lib/authz"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { UserDemographicsCharts } from "./demographics-charts"
import { DashboardPageHeader } from "@/components/dashboard-page-header"
import { PieChart } from "lucide-react"
import { fetchAllRows, lastTwelveMonths, monthKey } from "@/lib/report-utils"

export default async function UserDemographicsPage() {
    const supabase = await createDashboardClient()
    
    // Fetch profile data
    const profiles = await fetchAllRows((from, to) =>
        supabase.from('profiles').select('*').order('id').range(from, to)
    )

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
             // location column might be JSON or text based on schema history
             if (typeof profile.location === 'string') {
                 location = profile.location
             } else if (typeof profile.location === 'object' && profile.location?.province) {
                 location = profile.location.province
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

    const growthChartData = lastTwelveMonths().map(month => ({
        name: month.label,
        users: growthData[month.key] || 0
    }))

    return (
        <div className="flex flex-1 flex-col gap-3 sm:gap-4 pt-0">
            <DashboardPageHeader title="User Demographics" description="User growth, roles and where users are based." icon={<PieChart className="h-5 w-5" />} />
            <p className="max-w-3xl text-sm text-muted-foreground">
                Analyze user growth, role distribution, and location trends across ELIDZ to understand where engagement is strongest.
            </p>
            <UserDemographicsCharts 
                roleData={rolesChartData} 
                locationData={locationChartData} 
                growthData={growthChartData}
                totalUsers={profiles?.length || 0}
            />
        </div>
    );
}
