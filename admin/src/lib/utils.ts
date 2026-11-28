import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export const DASHBOARD_CARD_CLASS =
  "rounded-3xl border-0 bg-white/90 shadow-card backdrop-blur-sm dark:bg-slate-900/75"

export const FILTER_ROW_CLASS =
  "-mx-1 flex flex-nowrap gap-2 overflow-x-auto px-1 pb-3 pt-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:flex-wrap sm:overflow-visible sm:p-0"

export const MODAL_FIELD_CLASS =
  "h-10 sm:h-11 rounded-3xl border-0 bg-slate-50 shadow-field focus-visible:ring-orange-400/60 focus:ring-orange-400/60 dark:bg-slate-800"

export const MODAL_CANCEL_BUTTON_CLASS =
  "h-10 min-w-28 rounded-3xl border-0 bg-white px-5 shadow-raised hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700"
