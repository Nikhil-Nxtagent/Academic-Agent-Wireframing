import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Building2, LogIn, Pencil, Search, ChevronLeft, ChevronRight, Trash2, UserPlus, X } from "lucide-react";
import { toast } from "sonner";
import { useStore, type Institution } from "@/data/mockStore";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  ACCESS_MODULES, defaultViewPerms, togglePerm, useAccess,
  type OrgAssignment, type PartnerAdmin, type Perm, type PermSet,
} from "@/lib/access";

const PERMS: Perm[] = ["view", "edit", "create", "delete"];
const PERM_LABEL: Record<Perm, string> = { view: "View", edit: "Edit", create: "Create", delete: "Delete" };

export function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border bg-card p-4 shadow-[var(--shadow-soft)]">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-2xl font-semibold">{value}</div>
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle: string; actions?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold">{title}</h1>
        <p className="text-sm text-muted-foreground">{subtitle}</p>
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

/** Search box + 5-per-page paging shared by the Super Admin lists. */
export function usePagedSearch<T>(items: T[], fields: (t: T) => (string | undefined)[], pageSize = 5) {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const q = query.trim().toLowerCase();
  const filtered = q ? items.filter((t) => fields(t).some((v) => (v ?? "").toLowerCase().includes(q))) : items;
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, pageCount - 1);
  return {
    query,
    setQuery: (v: string) => { setQuery(v); setPage(0); },
    filtered,
    pageItems: filtered.slice(safePage * pageSize, safePage * pageSize + pageSize),
    page: safePage,
    pageCount,
    setPage,
    pageSize,
  };
}

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="relative max-w-sm">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input className="pl-9" placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

export function Pager({ page, pageCount, total, pageSize, noun, setPage }: {
  page: number; pageCount: number; total: number; pageSize: number; noun: string; setPage: (n: number) => void;
}) {
  if (pageCount <= 1) return null;
  return (
    <div className="flex items-center justify-between">
      <p className="text-xs text-muted-foreground">
        Showing {page * pageSize + 1}–{Math.min(total, (page + 1) * pageSize)} of {total} {noun}
      </p>
      <div className="flex items-center gap-2">
        <Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage(page - 1)}>
          <ChevronLeft className="mr-1 h-4 w-4" /> Previous
        </Button>
        <span className="text-xs text-muted-foreground">Page {page + 1} of {pageCount}</span>
        <Button size="sm" variant="outline" disabled={page >= pageCount - 1} onClick={() => setPage(page + 1)}>
          Next <ChevronRight className="ml-1 h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

export function OrgLogo({ inst, size = "h-9 w-9" }: { inst: Institution; size?: string }) {
  return (
    <span
      className={`flex ${size} shrink-0 items-center justify-center rounded-lg text-xs font-bold text-primary-foreground`}
      style={{ backgroundColor: inst.brandAccent }}
    >
      {inst.logoText}
    </span>
  );
}

/** Short "Organisation setup 3/5 · Learning setup 6/6" summary of an assignment. */
export function PermSummary({ perms }: { perms: Record<string, PermSet> }) {
  return (
    <div className="flex flex-wrap gap-1">
      {ACCESS_MODULES.map((m) => {
        const v = m.subModules.filter((s) => perms[s.key]?.view).length;
        const e = m.subModules.filter((s) => perms[s.key]?.edit).length;
        const c = m.subModules.filter((s) => perms[s.key]?.create).length;
        const d = m.subModules.filter((s) => perms[s.key]?.delete).length;
        return (
          <Badge key={m.key} variant="secondary" className="text-[10px] font-medium">
            {m.label}: View {v} · Edit {e} · Create {c} · Delete {d} / {m.subModules.length}
          </Badge>
        );
      })}
    </div>
  );
}

/** View / Edit / Create / Delete matrix for every module and sub-module. */
export function PermMatrix({ perms, onChange }: { perms: Record<string, PermSet>; onChange: (p: Record<string, PermSet>) => void }) {
  const setSub = (key: string, p: Perm, on: boolean) => onChange({ ...perms, [key]: togglePerm(perms[key] ?? { view: false, edit: false, create: false, delete: false }, p, on) });
  const setModule = (modKey: string, p: Perm, on: boolean) => {
    const next = { ...perms };
    ACCESS_MODULES.find((m) => m.key === modKey)!.subModules.forEach((s) => {
      next[s.key] = togglePerm(next[s.key] ?? { view: false, edit: false, create: false, delete: false }, p, on);
    });
    onChange(next);
  };
  return (
    <div className="space-y-3">
      {ACCESS_MODULES.map((m) => {
        const all = (p: Perm) => m.subModules.every((s) => perms[s.key]?.[p]);
        return (
          <div key={m.key} className="overflow-hidden rounded-lg border">
            <div className="grid grid-cols-[1fr_repeat(4,4.5rem)] items-center bg-muted/60 px-3 py-2 text-sm font-semibold">
              <span>{m.label}</span>
              {PERMS.map((p) => (
                <label key={p} className="flex items-center justify-center gap-1.5 text-xs">
                  <Checkbox checked={all(p)} onCheckedChange={(v) => setModule(m.key, p, !!v)} />
                  {PERM_LABEL[p]}
                </label>
              ))}
            </div>
            {m.subModules.map((s) => (
              <div key={s.key} className="grid grid-cols-[1fr_repeat(4,4.5rem)] items-center border-t px-3 py-2 text-sm">
                <span className="pl-3">{s.label}</span>
                {PERMS.map((p) => (
                  <div key={p} className="flex justify-center">
                    <Checkbox
                      aria-label={`${s.label} ${PERM_LABEL[p]}`}
                      checked={!!perms[s.key]?.[p]}
                      onCheckedChange={(v) => setSub(s.key, p, !!v)}
                    />
                  </div>
                ))}
              </div>
            ))}
          </div>
        );
      })}
      <p className="text-xs text-muted-foreground">
        View is on by default. Edit also turns on View and Create; Create and Delete each turn on View.
      </p>
    </div>
  );
}

/** Create or edit an admin's personal details plus their organisation assignments. */
export function AdminFormDialog({ initial, onClose }: { initial: Partial<PartnerAdmin>; onClose: () => void }) {
  const { institutions } = useStore();
  const access = useAccess();
  const [name, setName] = useState(initial.name ?? "");
  const [email, setEmail] = useState(initial.email ?? "");
  const [phone, setPhone] = useState(initial.phone ?? "");
  const [designation, setDesignation] = useState(initial.designation ?? "");
  const [active, setActive] = useState(initial.active ?? true);
  const [assignments, setAssignments] = useState<OrgAssignment[]>(initial.assignments ?? []);
  const [openOrg, setOpenOrg] = useState<string | null>(initial.assignments?.[0]?.institutionId ?? null);
  const [adding, setAdding] = useState("");

  const emailTaken = access.admins.some((a) => a.id !== initial.id && a.email.toLowerCase() === email.trim().toLowerCase());
  const valid = name.trim().length > 1 && /\S+@\S+\.\S+/.test(email) && !emailTaken && (!phone || /^[+\d][\d\s-]{6,}$/.test(phone));
  const unassigned = institutions.filter((i) => !assignments.some((a) => a.institutionId === i.id));

  const addOrg = (id: string) => {
    setAssignments((cur) => [...cur, { institutionId: id, perms: defaultViewPerms() }]);
    setOpenOrg(id);
    setAdding("");
  };

  const save = () => {
    access.saveAdmin({
      id: initial.id, name: name.trim(), email: email.trim(), phone: phone.trim(),
      designation: designation.trim() || undefined, active, assignments,
    });
    toast.success(initial.id ? "Admin updated" : `${name.trim()} created`);
    onClose();
  };

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{initial.id ? "Edit admin" : "New admin"}</DialogTitle>
          <DialogDescription>Add the admin's details, then assign one or more organisations with their access.</DialogDescription>
        </DialogHeader>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label>Full name *</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Anita Rao" />
          </div>
          <div className="grid gap-1.5">
            <Label>Email *</Label>
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="admin@organisation.edu" />
            {emailTaken && <span className="text-xs text-destructive">Another admin already uses this email.</span>}
          </div>
          <div className="grid gap-1.5">
            <Label>Phone</Label>
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98765 43210" />
          </div>
          <div className="grid gap-1.5">
            <Label>Designation</Label>
            <Input value={designation} onChange={(e) => setDesignation(e.target.value)} placeholder="Academic operations lead" />
          </div>
          <div className="flex items-center gap-2">
            <Switch checked={active} onCheckedChange={setActive} id="adm-active" />
            <Label htmlFor="adm-active">Active</Label>
          </div>
        </div>

        <div className="mt-2 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label>Assigned organisations ({assignments.length})</Label>
            {unassigned.length > 0 && (
              <Select value={adding} onValueChange={addOrg}>
                <SelectTrigger className="h-9 w-[240px]"><SelectValue placeholder="+ Assign organisation" /></SelectTrigger>
                <SelectContent>
                  {unassigned.map((i) => (
                    <SelectItem key={i.id} value={i.id}>{i.name}{i.code ? ` (${i.code})` : ""}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
          {assignments.length === 0 && (
            <div className="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">
              Not assigned yet — you can assign organisations now or later.
            </div>
          )}
          {assignments.map((a) => {
            const inst = institutions.find((i) => i.id === a.institutionId);
            if (!inst) return null;
            const open = openOrg === a.institutionId;
            return (
              <div key={a.institutionId} className="rounded-lg border">
                <div className="flex items-center gap-3 p-3">
                  <OrgLogo inst={inst} size="h-7 w-7" />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium">{inst.name}</div>
                    {!open && <div className="mt-1"><PermSummary perms={a.perms} /></div>}
                  </div>
                  <Button size="sm" variant="ghost" onClick={() => setOpenOrg(open ? null : a.institutionId)}>
                    {open ? "Done" : "Access"}
                  </Button>
                  <Button
                    size="icon" variant="ghost" aria-label={`Unassign ${inst.name}`}
                    onClick={() => setAssignments((cur) => cur.filter((x) => x.institutionId !== a.institutionId))}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
                {open && (
                  <div className="border-t p-3">
                    <PermMatrix
                      perms={a.perms}
                      onChange={(perms) => setAssignments((cur) => cur.map((x) => (x.institutionId === a.institutionId ? { ...x, perms } : x)))}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button disabled={!valid} onClick={save}>{initial.id ? "Save changes" : "Create admin"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Assign an existing admin to one organisation (or change their access there). */
export function AssignDialog({ orgId, adminId, onClose }: { orgId: string; adminId?: string; onClose: () => void }) {
  const { institutions } = useStore();
  const access = useAccess();
  const inst = institutions.find((i) => i.id === orgId);
  const existing = adminId ? access.admins.find((a) => a.id === adminId)?.assignments.find((x) => x.institutionId === orgId) : undefined;
  const [selected, setSelected] = useState(adminId ?? "");
  const [perms, setPerms] = useState<Record<string, PermSet>>(existing?.perms ?? defaultViewPerms());
  if (!inst) return null;
  const candidates = adminId ? access.admins.filter((a) => a.id === adminId) : access.admins.filter((a) => !a.assignments.some((x) => x.institutionId === orgId));

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{adminId ? "Change access" : "Assign admin"} · {inst.name}</DialogTitle>
          <DialogDescription>Choose the admin and what they can view, edit, create and delete in this organisation.</DialogDescription>
        </DialogHeader>
        {candidates.length === 0 ? (
          <div className="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">
            Every admin is already assigned here. <Link to="/super/admins" className="font-medium text-primary underline">Create a new admin</Link> first.
          </div>
        ) : (
          <>
            <div className="grid gap-1.5">
              <Label>Admin</Label>
              <Select value={selected} onValueChange={setSelected} disabled={!!adminId}>
                <SelectTrigger><SelectValue placeholder="Select admin" /></SelectTrigger>
                <SelectContent>
                  {candidates.map((a) => (
                    <SelectItem key={a.id} value={a.id}>{a.name} · {a.email}{!a.active ? " (inactive)" : ""}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <PermMatrix perms={perms} onChange={setPerms} />
          </>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button
            disabled={!selected}
            onClick={() => {
              access.assign(selected, orgId, perms);
              toast.success(adminId ? "Access updated" : "Admin assigned");
              onClose();
            }}
          >
            {adminId ? "Save access" : "Assign"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Organisation card: details, assigned admins and their access. */
export function OrgCard({
  inst, manage, onEdit, onDelete, onAssign, onChangeAccess,
}: {
  inst: Institution;
  manage?: boolean;
  onEdit?: () => void;
  onDelete?: () => void;
  onAssign?: () => void;
  onChangeAccess?: (adminId: string) => void;
}) {
  const access = useAccess();
  const { setActiveInstitutionId } = useStore();
  const navigate = useNavigate();
  const active = access.isOrgActive(inst.id);
  const admins = access.admins.filter((a) => a.assignments.some((x) => x.institutionId === inst.id));

  const openAs = (a: PartnerAdmin) => {
    access.setActingAs(a.id);
    setActiveInstitutionId(inst.id);
    navigate({ to: "/ops" });
  };

  return (
    <div className={`rounded-xl border bg-card p-4 shadow-[var(--shadow-soft)] ${active ? "" : "opacity-70"}`}>
      <div className="flex flex-wrap items-center gap-3">
        <OrgLogo inst={inst} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 font-semibold">
            {inst.name}
            {inst.code && <Badge variant="secondary">Organisation · {inst.code}</Badge>}
            <Badge variant={active ? "default" : "outline"}>{active ? "Active" : "Inactive"}</Badge>
          </div>
          <div className="mt-0.5 flex flex-wrap gap-x-4 text-xs text-muted-foreground">
            {inst.shortName && <span>Short name: {inst.shortName}</span>}
            <span>{inst.contactEmail || "No contact email"}</span>
            <span>{inst.website || "No website"}</span>
            <span>{admins.length} admin{admins.length === 1 ? "" : "s"} assigned</span>
          </div>
        </div>
        {manage && (
          <>
            <div className="flex items-center gap-2">
              <Switch
                id={`org-${inst.id}`}
                checked={active}
                aria-label={`${inst.name} active`}
                onCheckedChange={(v) => { access.setOrgActive(inst.id, v); toast.success(`${inst.name} ${v ? "activated" : "deactivated"}`); }}
              />
              <Label htmlFor={`org-${inst.id}`} className="text-xs">Active</Label>
            </div>
            <Button size="sm" variant="outline" onClick={onAssign}><UserPlus className="mr-1.5 h-4 w-4" /> Assign admin</Button>
            <Button size="icon" variant="ghost" aria-label="Edit organisation" onClick={onEdit}><Pencil className="h-4 w-4" /></Button>
            <Button size="icon" variant="ghost" aria-label="Delete organisation" onClick={onDelete}><Trash2 className="h-4 w-4 text-destructive" /></Button>
          </>
        )}
      </div>

      <div className="mt-3 divide-y rounded-lg border">
        {admins.length === 0 && (
          <div className="flex items-center gap-2 p-3 text-sm text-muted-foreground">
            <Building2 className="h-4 w-4" /> No admins assigned yet.
          </div>
        )}
        {admins.map((a) => {
          const asg = a.assignments.find((x) => x.institutionId === inst.id)!;
          return (
            <div key={a.id} className="flex flex-wrap items-center gap-3 p-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-sm font-medium">
                  {a.name}
                  {a.designation && <span className="text-xs font-normal text-muted-foreground">· {a.designation}</span>}
                  <Badge variant={a.active ? "secondary" : "outline"}>{a.active ? "Active" : "Inactive"}</Badge>
                  {a.assignments.length > 1 && <Badge variant="outline">{a.assignments.length} organisations</Badge>}
                </div>
                <div className="text-xs text-muted-foreground">{a.email}{a.phone ? ` · ${a.phone}` : ""}</div>
                <div className="mt-1.5"><PermSummary perms={asg.perms} /></div>
              </div>
              <Button size="sm" variant="ghost" disabled={!a.active || !active} onClick={() => openAs(a)}>
                <LogIn className="mr-1.5 h-4 w-4" /> Open as admin
              </Button>
              {manage && (
                <>
                  <Button size="sm" variant="ghost" onClick={() => onChangeAccess?.(a.id)}>Change access</Button>
                  <Button
                    size="icon" variant="ghost" aria-label={`Unassign ${a.name}`}
                    onClick={() => {
                      if (!window.confirm(`Unassign ${a.name} from ${inst.name}?`)) return;
                      access.unassign(a.id, inst.id);
                      toast.success(`${a.name} unassigned`);
                    }}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
