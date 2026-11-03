import type { ComponentProps } from "react"
import { Calendar } from "lucide-react"
import Link from "next/link"
import { createDashboardClient } from "@/lib/authz"
import { DashboardPageHeader } from "@/components/dashboard-page-header"
import { AnimatedDashboardButton } from "@/components/animated-dashboard-button"
import { OpportunitiesList } from "./opportunities-list"

export default async function OpportunitiesPage() {
    const supabase = await createDashboardClient()
    const { data: opportunities } = await supabase
        .from("opportunities")
        .select("*, tenant:tenants(name, logo_url), applications(count)")
        .order("created_at", { ascending: false })

    return (
        <div className="flex flex-1 flex-col gap-3 sm:gap-4 pt-0">
            <DashboardPageHeader
                title="Opportunities"
                description="Funding, programmes and services open to SMMEs and entrepreneurs."
                icon={<Calendar className="h-5 w-5" />}
                action={
                    <Link href="/dashboard/opportunities/create">
                        <AnimatedDashboardButton label="Post Opportunity" />
                    </Link>
                }
            />
            <OpportunitiesList opportunities={(opportunities || []) as ComponentProps<typeof OpportunitiesList>["opportunities"]} />
        </div>
    );
}
