"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { ArrowRight, Building2, CalendarClock, Search, Users } from "lucide-react"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { FILTER_ROW_CLASS } from "@/lib/utils"

interface OpportunityItem {
  id: string
  title: string
  description: string
  status: string
  type: string
  deadline?: string | null
  tenant?: { name?: string | null } | null
  applications?: { count: number }[]
}

type StatusFilter = "All" | "Open" | "Closed"

const DAY_MS = 24 * 60 * 60 * 1000

function deadlineTime(deadline?: string | null) {
  if (!deadline) return null
  const t = new Date(deadline).getTime()
  return Number.isNaN(t) ? null : t
}

function isPastDeadline(deadline?: string | null) {
  const t = deadlineTime(deadline)
  return t !== null && t < Date.now()
}

function isOpen(opp: OpportunityItem) {
  const status = (opp.status || "").toLowerCase()
  return (status === "active" || status === "open") && !isPastDeadline(opp.deadline)
}

/** Why a closed opportunity is closed: its deadline passed, or it was set inactive. */
function statusLabel(opp: OpportunityItem) {
  if (isOpen(opp)) return "Open"
  return isPastDeadline(opp.deadline) ? "Deadline passed" : "Inactive"
}

function deadlineText(deadline?: string | null) {
  const t = deadlineTime(deadline)
  if (t === null) return "Rolling intake"
  const date = new Date(t).toLocaleDateString("en-ZA", { day: "numeric", month: "short", year: "numeric" })
  const days = Math.ceil((t - Date.now()) / DAY_MS)
  if (days < 0) return `Closed ${date}`
  if (days === 0) return `Closes today`
  if (days <= 14) return `Closes in ${days} day${days === 1 ? "" : "s"}`
  return `Closes ${date}`
}

function closingSoon(deadline?: string | null) {
  const t = deadlineTime(deadline)
  return t !== null && t - Date.now() <= 14 * DAY_MS
}

function applicantCount(opp: OpportunityItem) {
  return opp.applications?.[0]?.count ?? 0
}

const TYPE_ACCENT: Record<string, string> = {
  funding: "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:ring-emerald-900",
  program: "bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:ring-sky-900",
  other: "bg-slate-100 text-slate-700 ring-slate-200 dark:bg-slate-800/60 dark:text-slate-300 dark:ring-slate-700",
}

function typeAccent(type: string) {
  return TYPE_ACCENT[(type || "").toLowerCase()] ?? "bg-orange-50 text-orange-700 ring-orange-200 dark:bg-orange-950/40 dark:text-orange-300 dark:ring-orange-900"
}

export function OpportunitiesList({ opportunities }: { opportunities: OpportunityItem[] }) {
  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("All")
  const [typeFilter, setTypeFilter] = useState("All")

  const types = useMemo(
    () => ["All", ...Array.from(new Set(opportunities.map((o) => o.type).filter(Boolean))).sort()],
    [opportunities],
  )

  const counts = useMemo(() => {
    const open = opportunities.filter(isOpen).length
    return { All: opportunities.length, Open: open, Closed: opportunities.length - open }
  }, [opportunities])

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return opportunities
      .filter((opp) => {
        const matchesSearch =
          !q ||
          (opp.title || "").toLowerCase().includes(q) ||
          (opp.description || "").toLowerCase().includes(q) ||
          (opp.type || "").toLowerCase().includes(q)
        const matchesStatus =
          statusFilter === "All" || (statusFilter === "Open" ? isOpen(opp) : !isOpen(opp))
        const matchesType = typeFilter === "All" || opp.type === typeFilter
        return matchesSearch && matchesStatus && matchesType
      })
      // Open ones first; within those, the soonest deadline first.
      .sort((a, b) => {
        const openDiff = Number(isOpen(b)) - Number(isOpen(a))
        if (openDiff !== 0) return openDiff
        return (deadlineTime(a.deadline) ?? Infinity) - (deadlineTime(b.deadline) ?? Infinity)
      })
  }, [opportunities, searchQuery, statusFilter, typeFilter])

  const chipClass = (active: boolean) =>
    `h-8 shrink-0 rounded-full border px-3 text-xs sm:text-sm transition-colors ${
      active
        ? "border-orange-500 bg-orange-500 text-white hover:bg-orange-500/90 hover:text-white"
        : "border-slate-200 bg-white/80 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-200 dark:hover:bg-slate-800"
    }`

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="relative w-full md:max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search opportunities..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-10 rounded-full bg-white/80 pl-10 dark:bg-slate-900/60"
          />
        </div>
        <div className={FILTER_ROW_CLASS}>
          {(["All", "Open", "Closed"] as const).map((status) => (
            <Button
              key={status}
              variant="ghost"
              size="sm"
              onClick={() => setStatusFilter(status)}
              className={chipClass(statusFilter === status)}
            >
              {status}
              <span className={`ml-1.5 tabular-nums ${statusFilter === status ? "text-white/80" : "text-muted-foreground"}`}>
                {counts[status]}
              </span>
            </Button>
          ))}
        </div>
      </div>

      {types.length > 2 && (
        <div className={FILTER_ROW_CLASS}>
          {types.map((type) => (
            <Button
              key={type}
              variant="ghost"
              size="sm"
              onClick={() => setTypeFilter(type)}
              className={chipClass(typeFilter === type)}
            >
              {type === "All" ? "All types" : type}
            </Button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {filtered.map((opp) => {
          const open = isOpen(opp)
          const applicants = applicantCount(opp)
          return (
            <Link key={opp.id} href={`/dashboard/opportunities/${opp.id}`} className="group block min-w-0">
              <Card className="flex h-full flex-col gap-0 overflow-hidden rounded-2xl border border-slate-200/80 bg-white/90 p-0 shadow-sm transition-all duration-200 group-hover:-translate-y-0.5 group-hover:border-orange-300 group-hover:shadow-md dark:border-slate-800 dark:bg-slate-900/75 dark:group-hover:border-orange-700">
                <div className="flex flex-1 flex-col gap-3 p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`truncate rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ring-1 ring-inset ${typeAccent(opp.type)}`}>
                      {opp.type || "Other"}
                    </span>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1.5 text-xs font-medium ${
                        open ? "text-emerald-700 dark:text-emerald-400" : "text-slate-500 dark:text-slate-400"
                      }`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${open ? "bg-emerald-500" : "bg-slate-400"}`} />
                      {statusLabel(opp)}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <h3 className="line-clamp-2 text-base font-semibold leading-snug tracking-tight text-slate-900 dark:text-slate-100">
                      {opp.title}
                    </h3>
                    <p className="line-clamp-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                      {opp.description}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-slate-100 bg-slate-50/70 px-4 py-3 text-xs text-slate-600 sm:px-5 dark:border-slate-800 dark:bg-slate-950/30 dark:text-slate-400">
                  <span className={`inline-flex items-center gap-1.5 ${open && closingSoon(opp.deadline) ? "font-medium text-orange-600 dark:text-orange-400" : ""}`}>
                    <CalendarClock className="h-3.5 w-3.5" />
                    {deadlineText(opp.deadline)}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5" />
                    {applicants} applicant{applicants === 1 ? "" : "s"}
                  </span>
                  <span className="inline-flex min-w-0 items-center gap-1.5">
                    <Building2 className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{opp.tenant?.name || "ELIDZ STP"}</span>
                  </span>
                  <ArrowRight className="ml-auto h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-orange-500" />
                </div>
              </Card>
            </Link>
          )
        })}

        {filtered.length === 0 && (
          <div className="col-span-full flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 py-12 text-center text-muted-foreground dark:border-slate-700">
            <p>{opportunities.length === 0 ? "No opportunities yet." : "No opportunities match these filters."}</p>
            {opportunities.length === 0 && (
              <Button variant="link" asChild className="mt-2">
                <Link href="/dashboard/opportunities/create">Post your first opportunity</Link>
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
