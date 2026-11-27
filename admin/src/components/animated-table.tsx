"use client"

import { ReactNode } from "react"
import { Loader2 } from "lucide-react"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { cn } from "@/lib/utils"

interface Column {
  header: string
  align?: "left" | "right" | "center"
  className?: string
}

interface AnimatedTableProps {
  columns: Column[]
  data: any[]
  loading?: boolean
  emptyMessage?: string
  renderRow: (item: any, index: number) => ReactNode
  theme?: "teal" | "indigo" | "blue" | "purple" | "emerald" | "orange" | "violet"
  animationDelay?: number
}

// One neutral look for every table: colour is kept for content (badges, actions), not chrome.
// `theme` is still accepted so existing callers keep compiling.
const TABLE_CLASSES = {
  border: "",
  bg: "bg-card",
  headerBg: "bg-slate-50 dark:bg-white/[0.03]",
  headerBorder: "border-slate-200 dark:border-white/10",
  headerText: "text-slate-500 dark:text-slate-400",
  rowBorder: "border-slate-100 dark:border-white/5",
  rowHover: "hover:bg-slate-50 dark:hover:bg-white/[0.03]",
}

export function AnimatedTable({
  columns,
  data,
  loading = false,
  emptyMessage = "No data available",
  renderRow,
  animationDelay = 0.06,
}: AnimatedTableProps) {
  const themeClass = TABLE_CLASSES

  return (
    <div
      className={cn(
        "rounded-2xl border-0 overflow-hidden shadow-card",
        themeClass.border,
        themeClass.bg
      )}
    >
      <div className="w-full overflow-x-auto">
        <div className="min-w-[700px]">
          <Table>
        <TableHeader>
          <TableRow
            className={cn(
              "border-b",
              themeClass.headerBg,
              themeClass.headerBorder
            )}
          >
            {columns.map((column, idx) => (
              <TableHead
                key={idx}
                className={cn(
                  "font-semibold text-[11px] uppercase tracking-wider py-2 md:py-3",
                  themeClass.headerText,
                  column.align === "right" && "text-right",
                  column.align === "center" && "text-center",
                  column.className
                )}
              >
                {column.header}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {loading ? (
            <TableRow>
              <TableCell
                colSpan={columns.length}
                className="py-6 sm:py-6 md:py-8 text-center text-sm text-muted-foreground"
              >
                <Loader2 className="h-4 w-4 animate-spin mx-auto" />
              </TableCell>
            </TableRow>
          ) : data.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={columns.length}
                className="py-6 sm:py-6 md:py-8 text-center text-sm text-muted-foreground"
              >
                {emptyMessage}
              </TableCell>
            </TableRow>
          ) : (
            data.map((item, index) => (
              <TableRow
                key={index}
                className={cn(
                  "table-row-waterfall-row transition-colors duration-200",
                  themeClass.rowBorder,
                  themeClass.rowHover
                )}
                style={{
                  // Capped so long tables don't keep the last rows waiting
                  ["--row-delay" as any]: `${Math.min(index, 12) * animationDelay}s`,
                }}
              >
                {renderRow(item, index)}
              </TableRow>
            ))
          )}
        </TableBody>
          </Table>
        </div>
      </div>
    </div>
  )
}
