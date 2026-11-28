"use client"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { getBundledTenantLogo } from "@/lib/tenant-logos"
import { cn } from "@/lib/utils"

type TenantLogoAvatarProps = {
  name: string
  logoUrl?: string | null
  className?: string
  initialsClassName?: string
}

// Shows the tenant's logo_url, falling back to the bundled logo for known tenants, then initials.
export function TenantLogoAvatar({ name, logoUrl, className, initialsClassName }: TenantLogoAvatarProps) {
  const bundledLogo = getBundledTenantLogo(name)
  const initials = name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase()

  return (
    <Avatar className={cn("rounded-2xl border border-border bg-white", className)}>
      <AvatarImage src={logoUrl || bundledLogo || undefined} alt={name} className="object-contain" />
      {bundledLogo && logoUrl ? (
        // Remote logo failed to load: use the bundled copy instead of initials.
        <AvatarFallback className="rounded-2xl bg-white">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={bundledLogo} alt={name} className="size-full object-contain" />
        </AvatarFallback>
      ) : (
        <AvatarFallback className={cn("rounded-2xl font-semibold", initialsClassName)}>{initials}</AvatarFallback>
      )}
    </Avatar>
  )
}
