"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Save, X } from "lucide-react";
import { DashboardPageHeader } from "@/components/dashboard-page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { saveAccessLevelPermissions, type PermissionDef } from "../actions";

export function PermissionsClient({
  levels,
  selectedLevel,
  actorLevel,
  isSuperAdmin,
  allPermissions,
  initialPermissions,
}: {
  /** Access levels (Super Admin always has everything and isn't listed). */
  levels: string[];
  selectedLevel?: string;
  /** The editor's own level; only a Super Admin may change it. */
  actorLevel: string | null;
  isSuperAdmin: boolean;
  allPermissions: PermissionDef[];
  initialPermissions: Record<string, string[]>;
}) {
  const router = useRouter();
  const [permissions, setPermissions] = useState<Record<string, string[]>>(initialPermissions);
  const [dirty, setDirty] = useState<Set<string>>(new Set());
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const categories = useMemo(() => {
    const map = new Map<string, PermissionDef[]>();
    for (const perm of allPermissions) {
      const list = map.get(perm.category) ?? [];
      list.push(perm);
      map.set(perm.category, list);
    }
    return Array.from(map, ([name, perms]) => ({ name, perms }));
  }, [allPermissions]);

  const displayed = selectedLevel && levels.includes(selectedLevel) ? [selectedLevel] : levels;
  const single = displayed.length === 1;

  // Mirrors saveAccessLevelPermissions: non-Super Admins can't edit their own level.
  const canEdit = (level: string) => isSuperAdmin || level !== actorLevel;

  function update(level: string, change: (current: Set<string>) => void) {
    if (!canEdit(level)) return;
    setPermissions((prev) => {
      const current = new Set(prev[level] ?? []);
      change(current);
      return { ...prev, [level]: Array.from(current) };
    });
    setDirty((prev) => new Set(prev).add(level));
    setSaveError(null);
    setSaved(false);
  }

  async function handleSave() {
    setIsSaving(true);
    setSaveError(null);
    for (const level of dirty) {
      const result = await saveAccessLevelPermissions(level, permissions[level] ?? []);
      if (!result.success) {
        setSaveError(`${level}: ${result.error}`);
        setIsSaving(false);
        return;
      }
    }
    setDirty(new Set());
    setIsSaving(false);
    setSaved(true);
    router.refresh();
  }

  function handleReset() {
    setPermissions(initialPermissions);
    setDirty(new Set());
    setSaveError(null);
    setSaved(false);
  }

  return (
    <div className="flex flex-1 flex-col gap-4 pt-0">
      <DashboardPageHeader
        title={single ? `Permissions — ${displayed[0]}` : "Manage Permissions"}
        backHref="/dashboard/users/roles"
        className="pb-2"
        action={
          dirty.size > 0 ? (
            <div className="flex gap-2">
              <Button variant="outline" size="sm" className="rounded-3xl" onClick={handleReset} disabled={isSaving}>
                <X className="mr-1.5 h-4 w-4" /> Reset
              </Button>
              <Button size="sm" className="rounded-3xl" onClick={handleSave} disabled={isSaving}>
                <Save className="mr-1.5 h-4 w-4" /> {isSaving ? "Saving…" : "Save changes"}
              </Button>
            </div>
          ) : null
        }
      />
      <p className="max-w-3xl text-sm italic text-muted-foreground">
        Changes apply to every admin on the level the next time they load a page. Super Admins always
        have full access, so they aren&apos;t listed here.
        {!isSuperAdmin && actorLevel ? ` Your own level (${actorLevel}) can only be changed by a Super Admin.` : ""}
      </p>

      {saveError && (
        <div className="rounded-2xl bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/30 dark:text-red-200">
          Failed to save. {saveError}
        </div>
      )}
      {saved && dirty.size === 0 && (
        <div className="flex items-center gap-2 rounded-2xl bg-green-50 p-3 dark:bg-green-950/30">
          <CheckCircle2 className="h-4 w-4 text-green-600 dark:text-green-400" />
          <p className="text-sm text-green-800 dark:text-green-200">Permissions saved.</p>
        </div>
      )}

      <div className={single ? "grid gap-4" : "grid gap-4 md:grid-cols-2 xl:grid-cols-3"}>
        {displayed.map((level) => {
          const assigned = new Set(permissions[level] ?? []);
          const editable = canEdit(level);
          return (
            <Card
              key={level}
              className="flex flex-col rounded-3xl border-0 bg-white/90 shadow-[0_10px_30px_rgba(2,6,23,0.08)] backdrop-blur-sm dark:bg-slate-900/75 dark:shadow-[0_10px_30px_rgba(2,6,23,0.35)]"
            >
              <CardHeader className="pb-3">
                <CardTitle className="text-base">{level}</CardTitle>
                <p className="text-xs text-muted-foreground">
                  {assigned.size} of {allPermissions.length} permissions
                  {!editable ? " · read only" : ""}
                </p>
              </CardHeader>
              <CardContent className={single ? "grid gap-x-8 gap-y-5 md:grid-cols-2" : "flex flex-col gap-4"}>
                {categories.map(({ name, perms }) => {
                  const all = perms.every((p) => assigned.has(p.permission_key));
                  return (
                    <div key={name}>
                      <div className="mb-2 flex items-center justify-between">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{name}</p>
                        {editable && (
                          <button
                            type="button"
                            className="text-[11px] font-medium text-indigo-600 hover:underline dark:text-indigo-300"
                            onClick={() =>
                              update(level, (current) =>
                                perms.forEach((p) =>
                                  all ? current.delete(p.permission_key) : current.add(p.permission_key)
                                )
                              )
                            }
                          >
                            {all ? "None" : "All"}
                          </button>
                        )}
                      </div>
                      <div className="space-y-2">
                        {perms.map((perm) => (
                          <div key={perm.permission_key} className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <Label
                                htmlFor={`${level}-${perm.permission_key}`}
                                className="cursor-pointer text-sm font-normal leading-tight"
                              >
                                {perm.name}
                              </Label>
                              <p className="mt-0.5 text-[11px] leading-tight text-muted-foreground">{perm.description}</p>
                            </div>
                            <Switch
                              id={`${level}-${perm.permission_key}`}
                              checked={assigned.has(perm.permission_key)}
                              onCheckedChange={() =>
                                update(level, (current) => {
                                  if (current.has(perm.permission_key)) current.delete(perm.permission_key);
                                  else current.add(perm.permission_key);
                                })
                              }
                              disabled={!editable}
                              className="mt-0.5 shrink-0"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
