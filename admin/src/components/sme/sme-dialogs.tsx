import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { AnimatedDashboardButton } from "@/components/animated-dashboard-button"
import { FloatingLabelInput, FloatingLabelSelect, SelectItem } from "@/components/floating-input"
import { ExternalLink, FileText, Package, ShieldCheck } from "lucide-react"
import { useSmmeDetails, statusBadge, docLabel, type SmmeLite } from "@/hooks/use-smmes"
import { useVisitTracker } from "@/hooks/use-visit-tracker"

interface AddSmmeDialogProps {
    open: boolean
    onOpenChange: (open: boolean) => void
    onAddSmme: (data: { name: string; email: string; organization: string; role: string }) => Promise<void>
}

export function AddSmmeDialog({ open, onOpenChange, onAddSmme }: AddSmmeDialogProps) {
    const [loading, setAddLoading] = useState(false)
    const [error, setAddError] = useState<string | null>(null)
    const [role, setRole] = useState("SME")

    const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        setAddLoading(true)
        setAddError(null)

        const formData = new FormData(event.currentTarget)
        const data = {
            name: formData.get("name") as string,
            email: formData.get("email") as string,
            organization: formData.get("organization") as string,
            role: formData.get("role") as string,
        }

        try {
            await onAddSmme(data)
            onOpenChange(false)
            setRole("SME")
        } catch (e: any) {
            setAddError(e.message)
        } finally {
            setAddLoading(false)
        }
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[560px] rounded-3xl border-0 bg-white/90 p-4 md:p-6 shadow-card backdrop-blur-sm dark:bg-slate-900/80">
                <form onSubmit={handleSubmit}>
                    <DialogHeader>
                        <DialogTitle>Add Verified SMME</DialogTitle>
                        <DialogDescription>
                            Add a new SMME user. They will receive an email invite and be automatically verified.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-3 py-2 md:gap-4 md:py-4">
                        {error && (
                            <div className="rounded-xl border border-red-200 bg-red-50 p-2 text-sm text-red-500 dark:border-red-900/40 dark:bg-red-950/20">
                                {error}
                            </div>
                        )}
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <FloatingLabelInput
                                id="name"
                                name="name"
                                label="Name"
                                placeholder="Acme Innovations"
                                className="rounded-3xl bg-slate-800"
                                required
                            />
                            <FloatingLabelInput
                                id="email"
                                name="email"
                                type="email"
                                label="Email"
                                placeholder="contact@company.com"
                                className="rounded-3xl bg-slate-800"
                                required
                            />
                            <FloatingLabelInput
                                id="organization"
                                name="organization"
                                label="Organization"
                                placeholder="Acme Group"
                                className="rounded-3xl bg-slate-800"
                                required
                            />
                            <FloatingLabelSelect
                                label="Role"
                                value={role}
                                onValueChange={setRole}
                                className="rounded-3xl bg-slate-800"
                            >
                                <SelectItem value="SME">SME</SelectItem>
                                <SelectItem value="SMME">SMME</SelectItem>
                            </FloatingLabelSelect>
                            <input type="hidden" name="role" value={role} />
                        </div>
                    </div>
                    <DialogFooter className="justify-center sm:justify-center">
                        <Button type="button" variant="outline" className="rounded-2xl mt-1" onClick={() => onOpenChange(false)} disabled={loading}>
                            Cancel
                        </Button>
                        <AnimatedDashboardButton
                            type="submit"
                            variant="green"
                            disabled={loading}
                            className="rounded-3xl h-10 px-5"
                            label={loading ? "Adding..." : "Add SMME"}
                        />
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    )
}

interface SmmeDetailsDialogProps {
    open: boolean
    onOpenChange: (open: boolean) => void
    smme: SmmeLite | null
}

type PreviewKind = "image" | "pdf" | "other"

const IMAGE_EXTENSIONS = ["jpg", "jpeg", "png", "gif", "webp", "bmp", "svg", "avif"]

/** Work out how to preview a (usually signed) storage URL from its file extension. */
function previewKind(url: string): PreviewKind {
    let path = url
    try {
        path = new URL(url).pathname
    } catch {
        path = url.split("?")[0]
    }
    const ext = path.split(".").pop()?.toLowerCase() ?? ""
    if (ext === "pdf" || url.includes("application/pdf")) return "pdf"
    if (IMAGE_EXTENSIONS.includes(ext) || url.startsWith("data:image/")) return "image"
    return "other"
}

function DocumentPreview({ url, label }: { url: string; label: string }) {
    const [failed, setFailed] = useState(false)
    const kind = previewKind(url)

    if (!url) {
        return (
            <div className="flex h-40 items-center justify-center rounded-lg bg-muted/50 text-sm text-muted-foreground">
                No file attached
            </div>
        )
    }

    if (kind === "pdf") {
        return (
            <iframe
                src={`${url}#toolbar=0&view=FitH`}
                title={`${label} preview`}
                loading="lazy"
                className="h-[26rem] w-full rounded-lg border bg-white"
            />
        )
    }

    if (kind === "image" && !failed) {
        return (
            <a href={url} target="_blank" rel="noopener noreferrer" className="block rounded-lg bg-muted/50 p-2">
                <img
                    src={url}
                    alt={`${label} preview`}
                    loading="lazy"
                    onError={() => setFailed(true)}
                    className="mx-auto max-h-[26rem] w-auto rounded-md object-contain"
                />
            </a>
        )
    }

    return (
        <div className="flex h-40 flex-col items-center justify-center gap-2 rounded-lg bg-muted/50 text-center">
            <FileText className="h-10 w-10 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
                {failed ? "Preview couldn't be loaded" : "Preview not available for this file type"}
            </p>
            <Button variant="outline" size="sm" className="rounded-3xl" asChild>
                <a href={url} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="mr-2 h-4 w-4" />
                    Open file
                </a>
            </Button>
        </div>
    )
}

export function SmmeDetailsDialog({ open, onOpenChange, smme }: SmmeDetailsDialogProps) {
    const { documents, products, services, loading, error } = useSmmeDetails(smme?.id || null)
    const { trackServiceVisit, trackProductVisit } = useVisitTracker()

    const docByType = documents.reduce((map, d) => {
        if (!map.has(d.document_type)) map.set(d.document_type, d)
        return map
    }, new Map<string, any>())

    const requiredTypes = ["Business Registration", "ID Document", "Business Profile"]
    const requiredSummary = {
        submitted: requiredTypes.map(t => docByType.get(t)).filter(Boolean).length,
        verified: requiredTypes.map(t => docByType.get(t)).filter(r => r?.status === "verified").length,
        total: requiredTypes.length
    }

    const hasOfferings = services.length > 0 || products.length > 0

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="flex max-h-[min(92dvh,60rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl sm:p-0 lg:max-w-6xl rounded-3xl border-0 bg-white/90 shadow-card backdrop-blur-sm dark:bg-slate-900/80">
                <DialogHeader className="shrink-0 px-4 pr-12 pt-4 pb-3 md:px-6 md:pt-6">
                    <DialogTitle className="flex items-center gap-2">
                        <ShieldCheck className="h-5 w-5" />
                        SMME Verification Details
                    </DialogTitle>
                    <DialogDescription>
                        Review {smme?.name}'s verification documents and business offerings.
                    </DialogDescription>
                </DialogHeader>

                {/* Scrollable body: header stays put, everything below scrolls */}
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-5 md:px-6 md:pb-6">
                    {error && (
                        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-500 dark:border-red-900/40 dark:bg-red-950/20">
                            {error}
                        </div>
                    )}

                    {loading ? (
                        <div className="flex items-center justify-center py-8">Loading details...</div>
                    ) : (
                        <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
                            {/* Left: verification documents with inline previews */}
                            <section className="min-w-0">
                                <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                                    <h4 className="font-semibold">Verification Documents</h4>
                                    <div className="flex gap-4 text-sm">
                                        <span className="text-muted-foreground">
                                            {requiredSummary.submitted}/{requiredSummary.total} submitted
                                        </span>
                                        <span className="text-navy-600">
                                            {requiredSummary.verified}/{requiredSummary.total} verified
                                        </span>
                                    </div>
                                </div>

                                {documents.length === 0 ? (
                                    <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                                        No documents submitted
                                    </p>
                                ) : (
                                    <div className="space-y-4">
                                        {documents.map((doc) => (
                                            <div key={doc.id} className="rounded-lg border p-3">
                                                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                                    <div className="flex min-w-0 items-center gap-3">
                                                        <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                                                        <div className="min-w-0">
                                                            <p className="font-medium">{docLabel(doc.document_type)}</p>
                                                            <p className="text-xs text-muted-foreground">
                                                                {new Date(doc.created_at).toLocaleDateString()}
                                                            </p>
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-2">
                                                        <Badge className={statusBadge(doc.status)}>{doc.status}</Badge>
                                                        {doc.document_url && (
                                                            <Button
                                                                variant="ghost"
                                                                size="icon"
                                                                className="h-8 w-8 rounded-full"
                                                                asChild
                                                            >
                                                                <a
                                                                    href={doc.document_url}
                                                                    target="_blank"
                                                                    rel="noopener noreferrer"
                                                                    aria-label={`Open ${docLabel(doc.document_type)} in a new tab`}
                                                                    title="Open in new tab"
                                                                >
                                                                    <ExternalLink className="h-4 w-4" />
                                                                </a>
                                                            </Button>
                                                        )}
                                                    </div>
                                                </div>
                                                {doc.status === "rejected" && doc.rejection_reason && (
                                                    <p className="mb-3 rounded-md bg-red-50 px-3 py-2 text-xs text-red-600 dark:bg-red-950/20">
                                                        Rejected: {doc.rejection_reason}
                                                    </p>
                                                )}
                                                <DocumentPreview url={doc.document_url} label={docLabel(doc.document_type)} />
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </section>

                            {/* Right: business offerings */}
                            <section className="min-w-0 lg:border-l lg:pl-6">
                                <h4 className="mb-3 font-semibold">Business Offerings</h4>
                                {!hasOfferings ? (
                                    <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                                        No services or products listed
                                    </p>
                                ) : (
                                    <div className="space-y-5">
                                        {services.length > 0 && (
                                            <div>
                                                <h5 className="mb-2 flex items-center gap-2 text-sm font-medium">
                                                    <Package className="h-4 w-4" />
                                                    Services ({services.length})
                                                </h5>
                                                <div className="space-y-2">
                                                    {services.map((service) => (
                                                        <div
                                                            key={service.id}
                                                            onClick={() => trackServiceVisit(service.id)}
                                                            className="cursor-pointer rounded-lg border p-3 transition-colors hover:bg-muted/50"
                                                        >
                                                            <div className="flex items-start justify-between gap-2">
                                                                <p className="min-w-0 font-medium">{service.name}</p>
                                                                <Badge variant="outline" className="shrink-0">{service.category}</Badge>
                                                            </div>
                                                            <p className="mt-1 text-sm text-muted-foreground">{service.description}</p>
                                                            {service.contact_email && (
                                                                <p className="mt-1 break-all text-xs text-muted-foreground">
                                                                    Contact: {service.contact_email}
                                                                </p>
                                                            )}
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}

                                        {products.length > 0 && (
                                            <div>
                                                <h5 className="mb-2 flex items-center gap-2 text-sm font-medium">
                                                    <Package className="h-4 w-4" />
                                                    Products ({products.length})
                                                </h5>
                                                <div className="space-y-2">
                                                    {products.map((product) => (
                                                        <div
                                                            key={product.id}
                                                            onClick={() => trackProductVisit(product.id)}
                                                            className="cursor-pointer rounded-lg border p-3 transition-colors hover:bg-muted/50"
                                                        >
                                                            <div className="flex gap-3">
                                                                {product.image_url && (
                                                                    <img
                                                                        src={product.image_url}
                                                                        alt={product.name}
                                                                        className="h-12 w-12 shrink-0 rounded-lg object-cover"
                                                                    />
                                                                )}
                                                                <div className="min-w-0 flex-1">
                                                                    <div className="flex items-start justify-between gap-2">
                                                                        <p className="min-w-0 font-medium">{product.name}</p>
                                                                        <Badge variant="outline" className="shrink-0">{product.category}</Badge>
                                                                    </div>
                                                                    <p className="mt-1 text-sm text-muted-foreground">{product.description}</p>
                                                                    {product.price && (
                                                                        <p className="mt-1 text-sm font-medium text-navy-600">{product.price}</p>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </section>
                        </div>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    )
}
