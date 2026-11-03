import { createDashboardClient } from "@/lib/authz"
import { DashboardPageHeader } from "@/components/dashboard-page-header"
import { createEmptyTenantForm, type TenantFacilityOption } from "@/lib/tenants"
import { TenantForm } from "../tenant-form"

async function getFacilities(): Promise<TenantFacilityOption[]> {
  const supabase = await createDashboardClient()
  const { data } = await supabase
    .from("facilities")
    .select("service_id, service_name")
    .order("service_name", { ascending: true })

  const seen = new Set<string>()
  return (data || []).filter((row) => {
    if (!row.service_id || seen.has(row.service_id)) return false
    seen.add(row.service_id)
    return true
  }) as TenantFacilityOption[]
}

export default async function CreateTenantPage() {
  const facilities = await getFacilities()

  return (
    <div className="flex flex-1 flex-col gap-4 pt-0">
      <DashboardPageHeader title="Add Tenant" description="Add a tenant or partner so it appears in the mobile app." backHref="/dashboard/tenants" />
      <TenantForm mode="create" initialValues={createEmptyTenantForm()} facilities={facilities} />
    </div>
  )
}
