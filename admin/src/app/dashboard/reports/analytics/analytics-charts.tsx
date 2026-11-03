"use client"

import { ChartPieDonutText } from "@/components/chart-pie-donut-text"

const CARD_CLASS = "rounded-3xl border-0 bg-white/90 shadow-card backdrop-blur-sm dark:bg-slate-900/75"

interface AnalyticsChartsProps {
    visitsByType: { name: string; count: number }[]
    topEntities: { name: string; count: number }[]
}

export function AnalyticsCharts({ visitsByType, topEntities }: AnalyticsChartsProps) {
    return (
        <>
            <ChartPieDonutText
                title="Visits by Type"
                description="Distribution of visits across entity categories"
                totalLabel="Visits"
                data={visitsByType.map(v => ({ name: v.name, value: v.count }))}
                innerRadius={70}
                outerRadius={105}
                cardClassName={CARD_CLASS}
            />

            <ChartPieDonutText
                title="Top Visited Items"
                description="Most popular services and products"
                totalLabel="Visits"
                data={topEntities.map(e => ({ name: e.name, value: e.count }))}
                innerRadius={70}
                outerRadius={105}
                cardClassName={CARD_CLASS}
            />
        </>
    )
}
