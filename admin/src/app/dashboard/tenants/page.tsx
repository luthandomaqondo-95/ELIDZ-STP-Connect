import Link from "next/link"
import { Building2 } from "lucide-react"
import { createDashboardClient } from "@/lib/authz"
import { DashboardPageHeader } from "@/components/dashboard-page-header"
import { AnimatedDashboardButton } from "@/components/animated-dashboard-button"
import { TenantsList } from "./tenants-list"
import type { TenantRecord } from "@/lib/tenants"

export default async function TenantsPage() {
  const supabase = await createDashboardClient()
  const { data: tenants } = await supabase
    .from("tenants")
    .select("*")
    .order("name", { ascending: true })

  return (
    <div className="flex flex-1 flex-col gap-4 pt-0">
      <DashboardPageHeader
        title="Tenants"
        description="Tenants and partners shown in the app's directory and opportunity publisher."
        icon={<Building2 className="h-5 w-5" />}
        action={
          <Link href="/dashboard/tenants/create">
            <AnimatedDashboardButton label="Add Tenant" />
          </Link>
        }
      />
      <TenantsList tenants={(tenants || []) as TenantRecord[]} />
    </div>
  )
}
