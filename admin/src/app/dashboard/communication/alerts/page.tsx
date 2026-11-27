"use client"

import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { useCallback, useEffect, useState } from "react"
import { toast } from "sonner"
import { BellRing, History, RefreshCw, Users } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { DashboardPageHeader } from "@/components/dashboard-page-header"
import { AnimatedDashboardButton } from "@/components/animated-dashboard-button"
import {
    FloatingLabelInput,
    FloatingLabelTextarea,
    FloatingLabelSelect,
    SelectItem,
} from "@/components/floating-input"

const EMPTY_ALERT = { targetAudience: "", type: "", title: "", message: "" }

type SentAlert = {
    id: string
    title: string
    message: string | null
    type: string | null
    targetAudience: string
    recipients: number
    sentBy: string | null
    sentAt: string
}

const AUDIENCE_LABELS: Record<string, string> = {
    all: "All users",
    entrepreneurs: "Entrepreneurs",
    smmes: "SMMEs",
    staff: "Staff",
    tenants: "Tenants",
    students: "Students",
}

const TYPE_STYLES: Record<string, { label: string; className: string }> = {
    info: { label: "Info", className: "bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300" },
    warning: { label: "Warning", className: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300" },
    critical: { label: "Critical", className: "bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300" },
    maintenance: { label: "Maintenance", className: "bg-violet-100 text-violet-800 dark:bg-violet-500/15 dark:text-violet-300" },
    alert: { label: "Alert", className: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300" },
}

function formatSentAt(iso: string) {
    const date = new Date(iso)
    const minutes = Math.round((Date.now() - date.getTime()) / 60_000)
    if (minutes < 1) return "Just now"
    if (minutes < 60) return `${minutes} min ago`
    const hours = Math.round(minutes / 60)
    if (hours < 24) return `${hours} h ago`
    return date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })
}

function RecentAlerts({ alerts, loading, error, onRefresh }: {
    alerts: SentAlert[]
    loading: boolean
    error: string | null
    onRefresh: () => void
}) {
    return (
        <Card className="flex w-full flex-col rounded-3xl border-0 bg-card shadow-card lg:sticky lg:top-4 lg:max-h-[calc(100vh-8rem)]">
            <CardHeader>
                <CardTitle className="flex items-center gap-2">
                    <History className="h-5 w-5" />
                    Recent Alerts
                </CardTitle>
                <CardDescription>Alerts already sent to app users.</CardDescription>
                <CardAction>
                <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 shrink-0 rounded-full"
                    onClick={onRefresh}
                    disabled={loading}
                    aria-label="Refresh recent alerts"
                    title="Refresh"
                >
                    <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
                </Button>
                </CardAction>
            </CardHeader>
            <CardContent className="min-h-0 flex-1 overflow-y-auto">
                {loading && alerts.length === 0 ? (
                    <div className="space-y-3">
                        {[0, 1, 2].map((i) => (
                            <Skeleton key={i} className="h-20 w-full rounded-2xl" />
                        ))}
                    </div>
                ) : error ? (
                    <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
                ) : alerts.length === 0 ? (
                    <p className="rounded-2xl border border-dashed p-6 text-center text-sm text-muted-foreground">
                        No alerts have been sent yet.
                    </p>
                ) : (
                    <ul className="space-y-3">
                        {alerts.map((alert) => {
                            const style = alert.type ? TYPE_STYLES[alert.type] : undefined
                            return (
                                <li key={alert.id} className="rounded-2xl bg-slate-50 p-3 ring-1 ring-inset ring-slate-200 dark:bg-white/[0.03] dark:ring-white/10">
                                    <div className="flex items-start justify-between gap-2">
                                        <p className="min-w-0 break-words font-medium text-slate-900 dark:text-slate-100">{alert.title}</p>
                                        {style && <Badge className={`shrink-0 border-0 ${style.className}`}>{style.label}</Badge>}
                                    </div>
                                    {alert.message && (
                                        <p className="mt-1 line-clamp-3 whitespace-pre-line text-sm text-muted-foreground">{alert.message}</p>
                                    )}
                                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                                        <span className="inline-flex items-center gap-1">
                                            <Users className="h-3.5 w-3.5" />
                                            {AUDIENCE_LABELS[alert.targetAudience] ?? alert.targetAudience} · {alert.recipients}
                                        </span>
                                        <span title={new Date(alert.sentAt).toLocaleString()}>{formatSentAt(alert.sentAt)}</span>
                                        {alert.sentBy && <span className="truncate">by {alert.sentBy}</span>}
                                    </div>
                                </li>
                            )
                        })}
                    </ul>
                )}
            </CardContent>
        </Card>
    )
}

export default function SendAlertsPage() {
    const [form, setForm] = useState(EMPTY_ALERT)
    const [sending, setSending] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [history, setHistory] = useState<SentAlert[]>([])
    const [historyLoading, setHistoryLoading] = useState(true)
    const [historyError, setHistoryError] = useState<string | null>(null)

    const loadHistory = useCallback(async () => {
        setHistoryLoading(true)
        setHistoryError(null)
        try {
            const res = await fetch("/api/admin/alerts?limit=20", { cache: "no-store" })
            const json = await res.json().catch(() => ({}))
            if (!res.ok) throw new Error(typeof json.error === "string" ? json.error : "Failed to load past alerts.")
            setHistory(Array.isArray(json.alerts) ? json.alerts : [])
        } catch (e) {
            setHistoryError(e instanceof Error ? e.message : "Failed to load past alerts.")
        } finally {
            setHistoryLoading(false)
        }
    }, [])

    useEffect(() => {
        loadHistory()
    }, [loadHistory])

    const update = (field: keyof typeof EMPTY_ALERT) => (value: string) =>
        setForm((prev) => ({ ...prev, [field]: value }))

    async function handleSend() {
        setError(null)
        if (!form.targetAudience || !form.type || !form.title.trim() || !form.message.trim()) {
            setError("Please choose an audience and type, and fill in the title and message.")
            return
        }

        setSending(true)
        try {
            const res = await fetch("/api/admin/alerts", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    title: form.title.trim(),
                    message: form.message.trim(),
                    type: form.type,
                    targetAudience: form.targetAudience,
                }),
            })
            const json = await res.json().catch(() => ({}))
            if (!res.ok) {
                const message = typeof json.error === "string" ? json.error : "Failed to send alert."
                setError(message)
                toast.error(message)
                return
            }
            toast.success(json.duplicate ? "This alert was already sent moments ago." : json.message ?? "Alert sent.")
            setForm(EMPTY_ALERT)
            if (!json.duplicate) loadHistory()
        } catch {
            setError("Failed to send alert.")
            toast.error("Failed to send alert.")
        } finally {
            setSending(false)
        }
    }

    return (
        <div className="flex flex-1 flex-col gap-3 sm:gap-4 pt-0">
            <DashboardPageHeader title="Send Alerts" description="Push an announcement to app users by audience." icon={<BellRing className="h-5 w-5" />} />
            <div className="grid items-start gap-3 sm:gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(320px,400px)]">
                <Card className="w-full lg:min-h-[calc(100vh-8rem)] rounded-3xl border-0 bg-card shadow-card ">
                    <CardHeader>
                        <CardTitle>Broadcast Alert</CardTitle>
                        <CardDescription>
                            Send a system-wide alert or notification to specific user groups.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4 sm:space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
                            <FloatingLabelSelect
                                label="Target Audience"
                                placeholder="Select audience"
                                value={form.targetAudience}
                                onValueChange={update("targetAudience")}
                                className="h-10 rounded-3xl border-transparent bg-orange-100/80 px-3 sm:h-11 sm:px-4 text-slate-900 shadow-field dark:bg-slate-800/80 dark:text-slate-100"
                            >
                                <SelectItem value="all">All Users</SelectItem>
                                <SelectItem value="entrepreneurs">Entrepreneurs Only</SelectItem>
                                <SelectItem value="smmes">SMMEs Only</SelectItem>
                                <SelectItem value="staff">Staff Only</SelectItem>
                            </FloatingLabelSelect>
                            <FloatingLabelSelect
                                label="Alert Type"
                                placeholder="Select type"
                                value={form.type}
                                onValueChange={update("type")}
                                className="h-10 rounded-3xl border-transparent bg-orange-100/80 px-3 sm:h-11 sm:px-4 text-slate-900 shadow-field dark:bg-slate-800/80 dark:text-slate-100"
                            >
                                <SelectItem value="info">Information</SelectItem>
                                <SelectItem value="warning">Warning</SelectItem>
                                <SelectItem value="critical">Critical</SelectItem>
                                <SelectItem value="maintenance">Maintenance</SelectItem>
                            </FloatingLabelSelect>
                        </div>

                        <FloatingLabelInput
                            id="title"
                            label="Title"
                            placeholder="Alert title"
                            value={form.title}
                            onChange={(e) => update("title")(e.target.value)}
                            maxLength={120}
                            className="h-10 rounded-3xl border-transparent bg-orange-100/80 px-3 sm:h-11 sm:px-4 text-slate-900 shadow-field dark:bg-slate-800/80 dark:text-slate-100"
                        />

                        <FloatingLabelTextarea
                            id="message"
                            label="Message"
                            placeholder="Type your message here..."
                            value={form.message}
                            onChange={(e) => update("message")(e.target.value)}
                            className="min-h-[140px] rounded-3xl border-transparent bg-orange-100/80 px-3 py-2.5 sm:px-4 sm:py-3 text-slate-900 shadow-field dark:bg-slate-800/80 dark:text-slate-100"
                        />

                        {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

                        <div className="pt-4">
                            <div className="mb-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
                                Delivery Tips
                            </div>
                            <div className="text-sm space-y-2 rounded-xl bg-slate-50 p-3 sm:p-4 text-slate-700 ring-1 ring-inset ring-slate-200 dark:bg-white/[0.03] dark:text-slate-300 dark:ring-white/10">
                                <p>• Keep alerts short and action-oriented for faster response.</p>
                                <p>• Use Critical only for urgent incidents to avoid alert fatigue.</p>
                                <p>• Include clear time windows and contact details when relevant.</p>
                            </div>
                        </div>
                    </CardContent>
                    <CardFooter className="justify-center gap-2">
                         <div className="text-xs text-muted-foreground flex items-center gap-2 mr-2">
                            <BellRing className="h-4 w-4" />
                            Will push to mobile devices
                        </div>
                        <Button
                            variant="outline"
                            type="button"
                            disabled={sending}
                            onClick={() => { setForm(EMPTY_ALERT); setError(null) }}
                            className="h-10 rounded-3xl border-0 bg-red-600 px-5 font-semibold text-white shadow-raised hover:bg-red-700 dark:bg-red-700 dark:hover:bg-red-800"
                        >
                            Cancel
                        </Button>
                        <AnimatedDashboardButton
                            label="Send Alert"
                            className="h-10 rounded-3xl px-5"
                            isLoading={sending}
                            disabled={sending}
                            onClick={handleSend}
                        />
                    </CardFooter>
                </Card>

                <RecentAlerts alerts={history} loading={historyLoading} error={historyError} onRefresh={loadHistory} />
            </div>
        </div>
    );
}
