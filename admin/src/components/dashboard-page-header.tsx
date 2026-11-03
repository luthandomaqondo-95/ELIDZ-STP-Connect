import { ReactNode } from "react"
import { AnimatedSeparator } from "@/components/animated-separator"
import { cn } from "@/lib/utils"
import { ArrowLeft, LayoutDashboard } from "lucide-react"
import Link from "next/link"

interface DashboardPageHeaderProps {
  title: ReactNode
  /** One line under the title saying what the page is for. */
  description?: ReactNode
  action?: ReactNode
  icon?: ReactNode
  rawIcon?: boolean
  className?: string
  backHref?: string
  backLabel?: string
}

export function DashboardPageHeader({
  title,
  description,
  action,
  icon,
  rawIcon = false,
  className,
  backHref,
  backLabel = "Go back",
}: DashboardPageHeaderProps) {
  const resolvedIcon = icon ?? <LayoutDashboard className="h-5 w-5" />

  return (
    <div className={cn("space-y-3", className)}>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
        <div className="flex min-w-0 items-center gap-3">
          {backHref ? (
            <Link
              href={backHref}
              aria-label={backLabel}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border-0 bg-orange-100 text-orange-700 shadow-raised transition-colors hover:bg-orange-200/80 dark:bg-orange-900/30 dark:text-orange-200 dark:hover:bg-orange-900/50"
            >
              <ArrowLeft className="h-5 w-5" />
            </Link>
          ) : rawIcon ? (
            <>{resolvedIcon}</>
          ) : (
            <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border-0 bg-orange-100 text-orange-700 shadow-raised dark:bg-orange-900/30 dark:text-orange-200">
              {resolvedIcon}
            </div>
          )}
          <div className="min-w-0">
            <h1 className="text-xl leading-tight font-semibold tracking-tight text-slate-900 sm:text-2xl dark:text-slate-100">
              {title}
            </h1>
            {description ? (
              <p className="mt-0.5 line-clamp-2 text-sm text-slate-500 dark:text-slate-400">{description}</p>
            ) : null}
          </div>
        </div>
        {action ? <div className="shrink-0 self-start sm:self-auto">{action}</div> : null}
      </div>
      <AnimatedSeparator
        className="!my-0"
        fullWidth
        lineClassName="w-full"
        color="#fb923c"
        showCenterDot={false}
      />
    </div>
  )
}

