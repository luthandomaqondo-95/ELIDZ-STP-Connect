// Bundled logos for known ELIDZ STP tenants (same files the mobile app ships), used when a
// tenant has no logo_url or its remote image fails to load.
const TENANT_LOGO_DIR = "/logos/tenants"

// Ordered: more specific keywords first (e.g. "kgibpo" before "kgi").
const TENANT_LOGO_MATCHERS: Array<[keywords: string[], file: string]> = [
  [["elidz", "eastlondonindustrialdevelopmentzone"], "/logos/blue text-idz logo.png"],
  [["kgibpo"], `${TENANT_LOGO_DIR}/kgi-bpo-logo.png`],
  [["kgi"], `${TENANT_LOGO_DIR}/kgi-holdings-logo.png`],
  [["samrc", "southafricanmedicalresearchcouncil"], `${TENANT_LOGO_DIR}/samrc-logo.png`],
  [["ecsa", "engineeringcouncil"], `${TENANT_LOGO_DIR}/ecsa-logo.png`],
  [["ecngo", "ecngc", "easterncapengo"], `${TENANT_LOGO_DIR}/ecngoc-logo.png`],
  [["eciti", "easterncapeinformationtechnology"], `${TENANT_LOGO_DIR}/eciti-logo.png`],
  [["cortexhub"], `${TENANT_LOGO_DIR}/cortex-hub-logo.png`],
  [["chemin"], `${TENANT_LOGO_DIR}/chemin-logo.png`],
  [["longlife"], `${TENANT_LOGO_DIR}/longlife-logo.png`],
  [["mfuraa"], `${TENANT_LOGO_DIR}/mfuraa-logo.png`],
  [["phokophela"], `${TENANT_LOGO_DIR}/phokophela-logo.png`],
  [["zizi"], `${TENANT_LOGO_DIR}/zizi-logo.png`],
  [["mscartisan"], `${TENANT_LOGO_DIR}/msc-artisan-logo.png`],
  [["buffalocity"], `${TENANT_LOGO_DIR}/buffalo-city-logo.png`],
  [["amnenvironmental"], `${TENANT_LOGO_DIR}/amn-environmental-logo.png`],
]

export function getBundledTenantLogo(name: string | null | undefined): string | null {
  const normalized = (name || "").toLowerCase().replace(/[^a-z0-9]/g, "")
  if (!normalized) return null
  const match = TENANT_LOGO_MATCHERS.find(([keywords]) => keywords.some((k) => normalized.includes(k)))
  return match ? match[1] : null
}
