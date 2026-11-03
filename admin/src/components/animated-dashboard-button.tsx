"use client"

import * as React from "react"
import { motion } from "motion/react"
import { Loader2 } from "lucide-react"

import { cn } from "@/lib/utils"

interface AnimatedDashboardButtonProps {
    label?: string
    isLoading?: boolean
    className?: string
    type?: "button" | "submit" | "reset"
    disabled?: boolean
    onClick?: () => void
    variant?: "blue" | "green"
}

// Solid brand colours with a small lift on hover. The button used to cycle its colour and
// pulse forever, which pulled the eye away from page content on every screen.
const VARIANT_CLASS = {
    blue: "bg-[#002147] text-white hover:bg-[#0a2f5c] focus-visible:ring-[#002147]/40 dark:bg-orange-500 dark:hover:bg-orange-400 dark:focus-visible:ring-orange-400/50",
    green: "bg-emerald-600 text-white hover:bg-emerald-700 focus-visible:ring-emerald-500/40",
}

export function AnimatedDashboardButton({
    label = "Dashboard",
    isLoading = false,
    className = "",
    type = "button",
    disabled = false,
    onClick,
    variant = "blue",
}: AnimatedDashboardButtonProps) {
    return (
        <motion.button
            type={type}
            disabled={disabled || isLoading}
            onClick={onClick}
            aria-busy={isLoading}
            className={cn(
                "relative inline-flex h-11 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full px-5 text-sm font-semibold shadow-raised transition-[background-color,box-shadow] hover:shadow-card focus-visible:outline-none focus-visible:ring-4 disabled:cursor-not-allowed disabled:opacity-60",
                "max-sm:h-10! max-sm:rounded-full! max-sm:px-4",
                VARIANT_CLASS[variant],
                className
            )}
            whileHover={disabled || isLoading ? undefined : { y: -1 }}
            whileTap={disabled || isLoading ? undefined : { scale: 0.97 }}
            transition={{ type: "spring", stiffness: 500, damping: 30 }}
        >
            {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            <span>{label}</span>
        </motion.button>
    )
}
