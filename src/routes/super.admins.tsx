import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { LogIn, Pencil, Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/data/mockStore";
import { useAccess, type PartnerAdmin } from "@/lib/access";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { AdminFormDialog, OrgLogo, PageHeader, Pager, PermSummary, SearchBox, usePagedSearch } from "@/components/super/super-ui";

export const Route = createFileRoute("/super/admins")({
  head: () => ({
    meta: [
      { title: "Admins — Super Admin" },
      { name: "description", content: "Create admins, edit their details and assign them to organisations with access controls." },
      { property: "og:title", content: "Admins — Super Admin" },
      { property: "og:description", content: "Manage organisation admins and their multi-organisation access." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminsPage,
});

function AdminsPage() {
  const { institutions, setActiveInstitutionId } = useStore();
  const access = useAccess();
  const navigate = useNavigate();
  const [editing, setEditing] = useState<Partial<PartnerAdmin> | null>(null);
  const list = usePagedSearch(access.admins, (a) => [a.name, a.email, a.phone]);

  const openAs = (a: PartnerAdmin) => {
    const first = a.assignments.find((x) => access.isOrgActive(x.institutionId));
    if (!first) return toast.error(`${a.name} has no active organisation`);
    access.setActingAs(a.id);
    setActiveInstitutionId(first.institutionId);
    navigate({ to: "/ops" });
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <PageHeader
        title="Admin"
        subtitle="Create admins, edit their details and assign them to one or more organisations."
        actions={<Button onClick={() => setEditing({})}><UserPlus className="mr-1.5 h-4 w-4" /> New admin</Button>}
      />
      <SearchBox value={list.query} onChange={list.setQuery} placeholder="Search admins by name, email or phone…" />
      <div className="space-y-3">
        {list.pageItems.length === 0 && (
          <div className="rounded-xl border bg-card p-6 text-center text-sm text-muted-foreground">
            {access.admins.length === 0 ? "No admins yet — create the first one." : `No admins match "${list.query}".`}
          </div>
        )}
        {list.pageItems.map((a) => (
          <div key={a.id} className="rounded-xl border bg-card p-4 shadow-[var(--shadow-soft)]">
            <div className="flex flex-wrap items-center gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 font-semibold">
                  {a.name}
                  {a.designation && <span className="text-xs font-normal text-muted-foreground">· {a.designation}</span>}
                  <Badge variant={a.active ? "default" : "outline"}>{a.active ? "Active" : "Inactive"}</Badge>
                </div>
                <div className="text-xs text-muted-foreground">{a.email}{a.phone ? ` · ${a.phone}` : ""}</div>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  id={`adm-${a.id}`}
                  checked={a.active}
                  aria-label={`${a.name} active`}
                  onCheckedChange={(v) => { access.setAdminActive(a.id, v); toast.success(`${a.name} ${v ? "activated" : "deactivated"}`); }}
                />
                <Label htmlFor={`adm-${a.id}`} className="text-xs">Active</Label>
              </div>
              <Button size="sm" variant="ghost" disabled={!a.active || a.assignments.length === 0} onClick={() => openAs(a)}>
                <LogIn className="mr-1.5 h-4 w-4" /> Open as admin
              </Button>
              <Button size="icon" variant="ghost" aria-label="Edit admin" onClick={() => setEditing(a)}><Pencil className="h-4 w-4" /></Button>
              <Button
                size="icon" variant="ghost" aria-label="Delete admin"
                onClick={() => {
                  if (!window.confirm(`Delete ${a.name}?`)) return;
                  access.deleteAdmin(a.id);
                  toast.success(`${a.name} deleted`);
                }}
              >
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </div>
            <div className="mt-3 divide-y rounded-lg border">
              {a.assignments.length === 0 && (
                <div className="p-3 text-sm text-muted-foreground">Not assigned to any organisation yet.</div>
              )}
              {a.assignments.map((x) => {
                const inst = institutions.find((i) => i.id === x.institutionId);
                if (!inst) return null;
                return (
                  <div key={x.institutionId} className="flex flex-wrap items-center gap-3 p-3">
                    <OrgLogo inst={inst} size="h-7 w-7" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-sm font-medium">
                        {inst.name}
                        {!access.isOrgActive(inst.id) && <Badge variant="outline">Organisation inactive</Badge>}
                      </div>
                      <div className="mt-1"><PermSummary perms={x.perms} /></div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <Pager {...list} total={list.filtered.length} noun="admins" />
      {editing && <AdminFormDialog initial={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
