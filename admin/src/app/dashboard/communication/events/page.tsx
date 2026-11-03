import { Suspense } from "react"
import { CalendarDays } from "lucide-react"

import { EventPublisher, PublishedEventsList } from "@/components/communication/publish-ui"
import { DashboardPageHeader } from "@/components/dashboard-page-header"
import { Skeleton } from "@/components/ui/skeleton"
import { getPublishedEventsForAdmin } from "@/lib/events"

function PublishedEventsListFallback() {
  return (
    <div className="rounded-3xl border-0 bg-white/90 p-6 shadow-card dark:bg-slate-900/75">
      <Skeleton className="mb-2 h-6 w-56 rounded-lg bg-slate-200 dark:bg-slate-700" />
      <Skeleton className="mb-6 h-4 max-w-xl rounded-lg bg-slate-200 dark:bg-slate-700" />
      <Skeleton className="mb-3 h-11 w-full rounded-2xl bg-slate-200 dark:bg-slate-700" />
      <div className="grid gap-4 md:grid-cols-2">
        <Skeleton className="h-56 rounded-3xl bg-slate-200 dark:bg-slate-700" />
        <Skeleton className="h-56 rounded-3xl bg-slate-200 dark:bg-slate-700" />
      </div>
    </div>
  )
}

async function PublishedEventsSection() {
  const items = await getPublishedEventsForAdmin()
  return <PublishedEventsList items={items} />
}

export default function EventsManagementPage() {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-3 pt-0">
      <DashboardPageHeader title="Publish Events" description="Publish events to the mobile app and track RSVPs." icon={<CalendarDays className="h-5 w-5" />} />
      <EventPublisher />
      <Suspense fallback={<PublishedEventsListFallback />}>
        <PublishedEventsSection />
      </Suspense>
    </div>
  )
}
