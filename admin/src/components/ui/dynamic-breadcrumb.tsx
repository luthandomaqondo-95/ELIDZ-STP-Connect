"use client"

import { usePathname } from "next/navigation"
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb"
import React from "react"

// Segments whose display name isn't just the title-cased slug.
const SEGMENT_LABELS: Record<string, string> = {
    smme: "SMME",
    "verified-smmes": "Verified SMMEs",
    all: "All Users",
    "admin-activity": "Admin Activity",
    innospace: "INNOSPACE",
}

const ID_SEGMENT = /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|\d+)$/i

function segmentLabel(segment: string) {
    const decoded = decodeURIComponent(segment)
    if (SEGMENT_LABELS[decoded]) return SEGMENT_LABELS[decoded]
    if (ID_SEGMENT.test(decoded)) return "Details"
    return decoded
        .split("-")
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ")
}

export function DynamicBreadcrumb() {
    const pathname = usePathname()
    const segments = pathname.split('/').filter(Boolean)

    const breadcrumbs = segments.map((segment, index) => {
        const href = `/${segments.slice(0, index + 1).join('/')}`
        const isLast = index === segments.length - 1
        const title = segmentLabel(segment)
        
        return {
            title,
            href,
            isLast
        }
    })

    return (
        <Breadcrumb>
            <BreadcrumbList className="font-semibold">
                {breadcrumbs.map((crumb, index) => (
                    <React.Fragment key={crumb.href}>
                         <BreadcrumbItem className={index === 0 ? "hidden md:block" : ""}>
                             {crumb.isLast ? (
                                 <BreadcrumbPage className="font-semibold">{crumb.title}</BreadcrumbPage>
                             ) : (
                                 <BreadcrumbLink href={crumb.href}>{crumb.title}</BreadcrumbLink>
                             )}
                         </BreadcrumbItem>
                         {!crumb.isLast && (
                             <BreadcrumbSeparator className={index === 0 ? "hidden md:block" : ""} />
                         )}
                    </React.Fragment>
                ))}
            </BreadcrumbList>
        </Breadcrumb>
    )
}

