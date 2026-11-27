import type { LucideIcon } from "lucide-react"
import Link from "next/link"
import type * as React from "react"

import { cn } from "@/lib/utils"

// Flat navigation rows: neutral at rest, a navy tint when selected. Every section uses the
// same treatment so colour is reserved for state, not decoration.
const SIDEBAR_TAB_CLASS = [
  "border-0 bg-transparent text-slate-700 shadow-none transition-colors",
  "hover:bg-slate-200/70 hover:text-slate-900",
  "data-[active=true]:bg-navy-700 data-[active=true]:font-semibold data-[active=true]:text-white",
  "data-[active=true]:hover:bg-navy-700 data-[active=true]:hover:text-white",
  "dark:text-slate-300 dark:hover:bg-white/5 dark:hover:text-white",
  "dark:data-[active=true]:bg-white/10 dark:data-[active=true]:text-white dark:data-[active=true]:hover:bg-white/10",
  "group-data-[collapsible=icon]:-ml-10 group-data-[collapsible=icon]:bg-transparent!",
].join(" ")

const ICON_CLASS = "text-slate-500 dark:text-slate-400"

export function sidebarTabClass(className?: string) {
  return cn(SIDEBAR_TAB_CLASS, className)
}

type SidebarTabIconProps = {
  icon: LucideIcon
  active?: boolean
  href?: string
} & Omit<React.ComponentProps<"button">, "children">

// Duplicates its tab's action for pointer users only, so it stays out of the tab order and the accessibility tree.
// When collapsed it lets clicks through to the tab underneath, which owns the tooltip.
export function SidebarTabIcon({
  icon: Icon,
  active = false,
  href,
  className,
  ...props
}: SidebarTabIconProps) {
  const classes = cn(
    "relative z-10 flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg outline-hidden transition-colors",
    "group-data-[collapsible=icon]:pointer-events-none",
    active ? "text-orange-500" : ICON_CLASS,
    className
  )
  const glyph = <Icon className="size-[18px]" strokeWidth={2} />

  if (href) {
    return (
      <Link href={href} aria-hidden tabIndex={-1} className={classes}>
        {glyph}
      </Link>
    )
  }

  return (
    <button type="button" aria-hidden tabIndex={-1} className={classes} {...props}>
      {glyph}
    </button>
  )
}
