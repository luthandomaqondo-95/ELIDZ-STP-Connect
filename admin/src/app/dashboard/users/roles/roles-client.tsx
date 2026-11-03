"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  Layers,
  Lock,
  MailPlus,
  Minus,
  Pencil,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Trash2,
  UsersRound,
} from "lucide-react";
import { toast } from "sonner";

import { DashboardPageHeader } from "@/components/dashboard-page-header";
import { AnimatedDashboardButton } from "@/components/animated-dashboard-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  createAccessLevel,
  deleteAccessLevel,
  setAdminAccessLevel,
  type AccessLevel,
  type PermissionDef,
  type RolesOverview,
} from "./actions";

const CARD =
  "rounded-3xl border-0 bg-white/90 shadow-[0_18px_40px_-12px_rgba(0,0,0,0.45),0_6px_14px_rgba(0,0,0,0.18)] backdrop-blur-sm dark:bg-slate-900/75 dark:shadow-[0_18px_40px_-10px_rgba(0,0,0,0.85),0_6px_14px_rgba(0,0,0,0.55)]";
const SECTION_TITLE = "text-sm font-semibold uppercase tracking-wide text-orange-600 dark:text-orange-300";

const APP_ROLE_DESCRIPTIONS: Record<string, string> = {
  Entrepreneur: "Entrepreneur using the mobile app.",
  SMME: "Small business using the mobile app.",
  Tenant: "Park tenant using the mobile app.",
};

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

export function RolesClient({
  overview,
  allPermissions,
  canManage,
  isSuperAdmin,
  actorLevel,
}: {
  overview: RolesOverview;
  allPermissions: PermissionDef[];
  canManage: boolean;
  isSuperAdmin: boolean;
  actorLevel: string | null;
}) {
  const { migrated, levels, admins, superAdmins, appRoles } = overview;
  const total = allPermissions.length;

  // Categories in master-list order, each with its permissions.
  const categories = React.useMemo(() => {
    const map = new Map<string, PermissionDef[]>();
    for (const perm of allPermissions) {
      const list = map.get(perm.category) ?? [];
      list.push(perm);
      map.set(perm.category, list);
    }
    return Array.from(map, ([name, perms]) => ({ name, perms }));
  }, [allPermissions]);

  // Mirrors saveAccessLevelPermissions: only a Super Admin may edit their own level.
  const canEditLevel = (level: string) => canManage && (isSuperAdmin || level !== actorLevel);

  const stats = [
    { label: "Super Admins", value: superAdmins, icon: ShieldAlert },
    { label: "Admins", value: admins.length, icon: ShieldCheck },
    { label: "Access levels", value: migrated ? levels.length : 0, icon: Layers },
    { label: "App users", value: appRoles.reduce((sum, r) => sum + r.users, 0), icon: UsersRound },
  ];

  return (
    <div className="flex flex-1 flex-col gap-5 pt-0">
      <DashboardPageHeader
        title="User Roles"
        icon={<ShieldCheck className="h-5 w-5" />}
        action={
          isSuperAdmin ? (
            <Link href="/dashboard/users/all">
              <AnimatedDashboardButton label="+ Invite Admin" />
            </Link>
          ) : undefined
        }
      />
      <p className="max-w-3xl text-sm italic text-muted-foreground">
        Super Admins have full access. Every other admin is on an access level that decides what they
        can do, so admins with different jobs can have different permissions.
      </p>

      {!migrated && (
        <div role="alert" className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-700/60 dark:bg-amber-900/20 dark:text-amber-100">
          Access levels aren&apos;t set up yet: every admin currently shares one set of permissions. Run the
          migration <code className="font-mono text-xs">20261104120000_admin_access_levels_and_invitations.sql</code> in
          Supabase to enable levels and admin invitations.
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(({ label, value, icon: Icon }) => (
          <div key={label} className={`${CARD} flex items-center gap-3 p-4`}>
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-200">
              <Icon className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="text-xl font-bold leading-tight">{value}</div>
              <div className="truncate text-xs text-muted-foreground">{label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Super Admin: full access, nothing to configure */}
      <section className={`${CARD} flex flex-col gap-3 p-5 sm:flex-row sm:items-center`}>
        <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-200">
          <ShieldAlert className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold">Super Admin</h2>
            <Badge variant="secondary" className="gap-1 rounded-full text-xs font-normal">
              <Lock className="h-3 w-3" /> Full access
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Can do everything, including inviting admins, creating access levels and deciding what each level can do.
          </p>
        </div>
        <div className="shrink-0 text-left sm:text-right">
          <div className="text-2xl font-bold leading-none">{superAdmins}</div>
          <div className="text-xs text-muted-foreground">{superAdmins === 1 ? "super admin" : "super admins"}</div>
        </div>
      </section>

      {/* Access levels */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className={SECTION_TITLE}>Admin access levels</h2>
          {canManage && migrated && <NewAccessLevelDialog levels={levels} />}
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          {levels.map((level) => (
            <AccessLevelCard
              key={level.name}
              level={level}
              total={total}
              categories={categories}
              editable={canEditLevel(level.name)}
              deletable={canManage && migrated}
              isOwnLevel={level.name === actorLevel}
            />
          ))}
        </div>
      </section>

      {/* Admins and their levels */}
      {admins.length > 0 && (
        <section className="space-y-3">
          <h2 className={SECTION_TITLE}>Admins</h2>
          <div className={`${CARD} overflow-hidden`}>
            <ul className="divide-y divide-border/60">
              {admins.map((admin) => (
                <li key={admin.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="truncate font-medium">{admin.name}</div>
                    <div className="truncate text-xs text-muted-foreground">{admin.email}</div>
                  </div>
                  {isSuperAdmin && migrated ? (
                    <AdminLevelSelect adminId={admin.id} current={admin.accessLevel} levels={levels.map((l) => l.name)} />
                  ) : (
                    <Badge variant="outline" className="w-fit rounded-full font-normal">
                      {admin.accessLevel ?? "No level (no access)"}
                    </Badge>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* Mobile app roles */}
      {appRoles.length > 0 && (
        <section className="space-y-3">
          <h2 className={SECTION_TITLE}>Mobile app roles</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {appRoles.map(({ role, users }) => (
              <article key={role} className={`${CARD} flex items-start gap-3 p-4`}>
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  <Smartphone className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-semibold">{role}</h3>
                    <span className="text-sm font-semibold">{plural(users, "user")}</span>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {APP_ROLE_DESCRIPTIONS[role] ?? "Mobile app user."} No dashboard access.
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Comparison matrix */}
      {levels.length > 1 && (
        <section className="space-y-3">
          <h2 className={SECTION_TITLE}>Compare access levels</h2>
          <div className={`${CARD} overflow-hidden`}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-sm">
                <thead>
                  <tr className="border-b border-border/60 text-left">
                    <th scope="col" className="px-4 py-3 font-medium">Permission</th>
                    {levels.map((level) => (
                      <th key={level.name} scope="col" className="whitespace-nowrap px-4 py-3 text-center font-medium">
                        {level.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {categories.map(({ name, perms }) => (
                    <React.Fragment key={name}>
                      <tr className="bg-orange-50/70 dark:bg-orange-950/20">
                        <th
                          scope="rowgroup"
                          colSpan={1 + levels.length}
                          className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-orange-700 dark:text-orange-300"
                        >
                          {name}
                        </th>
                      </tr>
                      {perms.map((perm) => (
                        <tr key={perm.permission_key} className="border-b border-border/40 last:border-0">
                          <th scope="row" className="px-4 py-2.5 text-left font-normal">
                            <div className="font-medium">{perm.name}</div>
                            {perm.description && <div className="text-xs text-muted-foreground">{perm.description}</div>}
                          </th>
                          {levels.map((level) => (
                            <td key={level.name} className="px-4 py-2.5 text-center">
                              {level.permissions.includes(perm.permission_key) ? (
                                <Check className="mx-auto h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-label="Granted" />
                              ) : (
                                <Minus className="mx-auto h-4 w-4 text-slate-400" aria-label="Not granted" />
                              )}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

function AccessLevelCard({
  level,
  total,
  categories,
  editable,
  deletable,
  isOwnLevel,
}: {
  level: AccessLevel;
  total: number;
  categories: { name: string; perms: PermissionDef[] }[];
  editable: boolean;
  deletable: boolean;
  isOwnLevel: boolean;
}) {
  const router = useRouter();
  const [deleting, setDeleting] = React.useState(false);
  const has = new Set(level.permissions);
  const count = level.permissions.filter((key) => categories.some((c) => c.perms.some((p) => p.permission_key === key))).length;
  const inUse = level.admins > 0 || level.pendingInvites > 0;

  async function onDelete() {
    if (!window.confirm(`Delete the "${level.name}" access level?`)) return;
    setDeleting(true);
    const result = await deleteAccessLevel(level.name);
    setDeleting(false);
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success(`Deleted "${level.name}"`);
    router.refresh();
  }

  return (
    <article className={`${CARD} flex flex-col gap-4 p-5`}>
      <header className="flex items-start gap-3">
        <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-200">
          <Layers className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-semibold">{level.name}</h3>
            {isOwnLevel && (
              <Badge variant="secondary" className="rounded-full text-xs font-normal">
                Your level
              </Badge>
            )}
            {level.pendingInvites > 0 && (
              <Badge variant="outline" className="gap-1 rounded-full text-xs font-normal">
                <MailPlus className="h-3 w-3" /> {plural(level.pendingInvites, "invite")} pending
              </Badge>
            )}
          </div>
          {level.description && <p className="mt-1 text-sm text-muted-foreground">{level.description}</p>}
        </div>
        <div className="shrink-0 text-right">
          <div className="text-2xl font-bold leading-none">{level.admins}</div>
          <div className="text-xs text-muted-foreground">{level.admins === 1 ? "admin" : "admins"}</div>
        </div>
      </header>

      <div>
        <div className="mb-1.5 flex items-center justify-between text-sm">
          <span className="font-medium">Permissions</span>
          <span className="text-muted-foreground">
            {count} of {total}
          </span>
        </div>
        <div
          className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
          role="progressbar"
          aria-valuenow={count}
          aria-valuemin={0}
          aria-valuemax={total}
          aria-label={`${level.name} has ${count} of ${total} permissions`}
        >
          <div className="h-full rounded-full bg-indigo-500" style={{ width: `${total ? (count / total) * 100 : 0}%` }} />
        </div>
      </div>

      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {categories.map(({ name, perms }) => {
          const inCategory = perms.filter((p) => has.has(p.permission_key)).length;
          return (
            <li
              key={name}
              className={`flex items-center justify-between rounded-2xl px-3 py-2 text-sm ${
                inCategory === 0 ? "bg-slate-100/70 text-muted-foreground dark:bg-slate-800/40" : "bg-orange-50 dark:bg-orange-950/30"
              }`}
            >
              <span className="truncate">{name}</span>
              <span
                className={`ml-2 shrink-0 text-xs font-medium ${
                  inCategory === perms.length ? "text-emerald-700 dark:text-emerald-300" : ""
                }`}
              >
                {inCategory}/{perms.length}
              </span>
            </li>
          );
        })}
      </ul>

      <footer className="mt-auto flex flex-wrap items-center justify-end gap-2 border-t border-border/60 pt-3">
        {!editable && (
          <span className="mr-auto text-xs text-muted-foreground">
            {isOwnLevel ? "Only a Super Admin can change your own level." : "Read only."}
          </span>
        )}
        {deletable && (
          <Button
            variant="ghost"
            size="sm"
            className="rounded-3xl text-red-600 hover:bg-red-50 hover:text-red-700 disabled:opacity-40 dark:text-red-400 dark:hover:bg-red-950/30"
            disabled={inUse || deleting}
            title={inUse ? "Move its admins and revoke its invitations first" : undefined}
            onClick={onDelete}
          >
            <Trash2 className="mr-1.5 h-3.5 w-3.5" /> Delete
          </Button>
        )}
        {editable && (
          <Button asChild variant="outline" size="sm" className="rounded-3xl px-4">
            <Link href={`/dashboard/users/roles/permissions?level=${encodeURIComponent(level.name)}`}>
              <Pencil className="mr-1.5 h-3.5 w-3.5" /> Edit permissions
            </Link>
          </Button>
        )}
      </footer>
    </article>
  );
}

function AdminLevelSelect({ adminId, current, levels }: { adminId: string; current: string | null; levels: string[] }) {
  const router = useRouter();
  const [value, setValue] = React.useState(current ?? "");
  const [saving, setSaving] = React.useState(false);

  async function onChange(next: string) {
    const previous = value;
    setValue(next);
    setSaving(true);
    const result = await setAdminAccessLevel(adminId, next);
    setSaving(false);
    if (!result.success) {
      setValue(previous);
      toast.error(result.error);
      return;
    }
    toast.success(`Moved to ${next}`);
    router.refresh();
  }

  return (
    <Select value={value} onValueChange={onChange} disabled={saving}>
      <SelectTrigger className="w-full rounded-3xl sm:w-56" aria-label="Access level">
        <SelectValue placeholder="No level (no access)" />
      </SelectTrigger>
      <SelectContent>
        {levels.map((level) => (
          <SelectItem key={level} value={level}>
            {level}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function NewAccessLevelDialog({ levels }: { levels: AccessLevel[] }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [copyFrom, setCopyFrom] = React.useState("none");
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    const result = await createAccessLevel({
      name,
      description,
      copyFrom: copyFrom === "none" ? null : copyFrom,
    });
    setSaving(false);
    if (!result.success) {
      setError(result.error);
      return;
    }
    toast.success(`Created "${name.trim()}"`);
    setOpen(false);
    setName("");
    setDescription("");
    setCopyFrom("none");
    router.push(`/dashboard/users/roles/permissions?level=${encodeURIComponent(name.trim().replace(/\s+/g, " "))}`);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="rounded-3xl">
          <Plus className="mr-1.5 h-4 w-4" /> New access level
        </Button>
      </DialogTrigger>
      <DialogContent className="rounded-3xl sm:max-w-[460px]">
        <form onSubmit={onSubmit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>New access level</DialogTitle>
            <DialogDescription>
              Name it after the job, e.g. &ldquo;Content Manager&rdquo;. You&apos;ll choose its permissions next.
            </DialogDescription>
          </DialogHeader>
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-2 text-sm text-red-600 dark:border-red-900/40 dark:bg-red-950/20 dark:text-red-300">
              {error}
            </div>
          )}
          <div className="grid gap-1.5">
            <Label htmlFor="level-name">Name</Label>
            <Input id="level-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="level-description">Description (optional)</Label>
            <Textarea
              id="level-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What admins on this level are responsible for"
              rows={2}
            />
          </div>
          <div className="grid gap-1.5">
            <Label>Start from</Label>
            <Select value={copyFrom} onValueChange={setCopyFrom}>
              <SelectTrigger className="rounded-xl">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No permissions</SelectItem>
                {levels.map((level) => (
                  <SelectItem key={level.name} value={level.name}>
                    Copy of {level.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" className="rounded-2xl" onClick={() => setOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" className="rounded-2xl" disabled={saving}>
              {saving ? "Creating…" : "Create and choose permissions"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
