import { TtsAutoRunner } from "@/components/ops/subject/TtsPanel";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, Outlet } from "@tanstack/react-router";
import { Settings2, ChevronRight, LoaderCircle, Lock, Eye, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { useAccess, classifyAction } from "@/lib/access";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { SemesterSelector } from "@/components/admin/common";
import { InstitutionSwitcher } from "@/components/ops/InstitutionSwitcher";
import { CampusSwitcher } from "@/components/ops/CampusSwitcher";
import { OpsSidebar, OpsMobileNav, useOpsActive } from "@/components/ops/OpsSidebar";
import { useStore } from "@/data/mockStore";

function Breadcrumb() {
  const { active, groupLabel } = useOpsActive();
  if (!active) return null;
  return (
    <nav className="hidden items-center gap-1.5 text-xs text-muted-foreground lg:flex">
      <span>Operations</span>
      {groupLabel && (
        <>
          <ChevronRight className="h-3 w-3" />
          <span>{groupLabel}</span>
        </>
      )}
      <ChevronRight className="h-3 w-3" />
      <span className="font-medium text-foreground">{active.label}</span>
    </nav>
  );
}

function ActingAsSwitcher() {
  const access = useAccess();
  const { institutions, setActiveInstitutionId } = useStore();
  return (
    <div className="hidden flex-col gap-1 lg:flex">
      <span className="px-2 text-[9px] font-semibold uppercase tracking-widest text-muted-foreground">Signed in as</span>
      <Select
        value={access.actingAs}
        onValueChange={(id) => {
          access.setActingAs(id);
          const a = access.admins.find((x) => x.id === id);
          const first = a && a.assignments.find((x) => access.isOrgActive(x.institutionId));
          if (first) setActiveInstitutionId(first.institutionId);
        }}
      >
        <SelectTrigger className="h-9 w-[200px]"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="super">Super Admin (full access)</SelectItem>
          {access.admins.filter((a) => a.active).map((a) => (
            <SelectItem key={a.id} value={a.id}>
              {a.name} · {a.assignments.length === 1
                ? institutions.find((i) => i.id === a.assignments[0].institutionId)?.code || "Organisation"
                : `${a.assignments.length} organisations`}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function NoAccess({ label }: { label: string }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center p-16 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted"><Lock className="h-5 w-5" /></div>
      <h2 className="mt-4 text-lg font-semibold">No access to {label}</h2>
      <p className="mt-1 text-sm text-muted-foreground">Ask your Super Admin to give you View access to this module.</p>
    </div>
  );
}

/** Applies the acting admin's View / Edit / Create rights to the current page. */
function GuardedOutlet() {
  const { activeInstitutionId } = useStore();
  const access = useAccess(activeInstitutionId);
  const { active, pathname } = useOpsActive();
  const perm = access.permForPath(pathname);
  if (perm && !perm.view) return <NoAccess label={active?.label ?? "this page"} />;
  const readOnly = perm && !perm.edit && !perm.create;
  return (
    <div
      onClickCapture={(e) => {
        if (!perm) return;
        const el = (e.target as HTMLElement).closest("button, [role='menuitem'], [role='checkbox'], [role='switch'], a");
        if (!el) return;
        const label = el.getAttribute("aria-label") || el.textContent || "";
        const kind = classifyAction(label);
        if (!kind || perm[kind]) return;
        e.preventDefault();
        e.stopPropagation();
        toast.error(`You don't have ${kind[0].toUpperCase() + kind.slice(1)} access to ${active?.label ?? "this module"}`);
      }}
    >
      {perm && !access.isSuper && (perm && (!perm.edit || !perm.create || !perm.delete)) && (
        <div className="flex flex-wrap items-center gap-2 border-b bg-muted/50 px-6 py-2 text-xs text-muted-foreground">
          <Eye className="h-3.5 w-3.5" />
          {readOnly ? "View only" : "Limited access"} — you can
          {perm.view && <Badge variant="secondary">View</Badge>}
          {perm.edit && <Badge variant="secondary">Edit</Badge>}
          {perm.create && <Badge variant="secondary">Create</Badge>}
          {perm.delete && <Badge variant="secondary">Delete</Badge>}
          in {active?.label}.
        </div>
      )}
      <Outlet />
      <TtsAutoRunner />
    </div>
  );
}

function PartnerLock() {
  // A partner admin is pinned to their own partner workspace.
  const { actorOrgIds } = useAccess();
  const { activeInstitutionId, setActiveInstitutionId } = useStore();
  const key = actorOrgIds?.join(",");
  useEffect(() => {
    if (actorOrgIds && actorOrgIds.length > 0 && !actorOrgIds.includes(activeInstitutionId)) setActiveInstitutionId(actorOrgIds[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, activeInstitutionId, setActiveInstitutionId]);
  return null;
}

export function OpsShell() {
  const access = useAccess();
  const [collapsed, setCollapsed] = useState(false);
  const { institutions, activeInstitutionId, setActiveInstitutionId } = useStore();
  const [switchingTo, setSwitchingTo] = useState<string | null>(null);
  const [minimumElapsed, setMinimumElapsed] = useState(false);
  const [contentReady, setContentReady] = useState(false);
  const switchSequence = useRef(0);

  const switchPartner = useCallback((id: string) => {
    if (id === activeInstitutionId || switchingTo) return;
    switchSequence.current += 1;
    setSwitchingTo(id);
    setMinimumElapsed(false);
    setContentReady(false);
    setActiveInstitutionId(id);
  }, [activeInstitutionId, setActiveInstitutionId, switchingTo]);

  useEffect(() => {
    if (!switchingTo) return;
    const sequence = switchSequence.current;
    const timer = window.setTimeout(() => {
      if (switchSequence.current === sequence) setMinimumElapsed(true);
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [switchingTo]);

  useEffect(() => {
    if (!switchingTo || activeInstitutionId !== switchingTo) return;
    const sequence = switchSequence.current;
    let secondFrame = 0;
    const firstFrame = window.requestAnimationFrame(() => {
      secondFrame = window.requestAnimationFrame(() => {
        if (switchSequence.current === sequence) setContentReady(true);
      });
    });
    return () => {
      window.cancelAnimationFrame(firstFrame);
      if (secondFrame) window.cancelAnimationFrame(secondFrame);
    };
  }, [activeInstitutionId, switchingTo]);

  useEffect(() => {
    if (switchingTo && minimumElapsed && contentReady) setSwitchingTo(null);
  }, [contentReady, minimumElapsed, switchingTo]);

  const destination = institutions.find((item) => item.id === switchingTo);

  return (
    <div className="flex min-h-screen w-full flex-col" aria-busy={switchingTo ? true : undefined}>
      <header className="sticky top-0 z-40 border-b bg-card">
        <div className="flex min-h-20 items-center gap-3 px-4 py-2">
          <Link to="/ops" className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-indigo text-white">
              <Settings2 className="h-4 w-4" />
            </div>
            <div className="flex flex-col leading-tight">
              <span className="text-sm font-semibold">Operations Admin</span>
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                System setup
              </span>
            </div>
          </Link>
          <div className="mx-2 hidden h-6 w-px bg-border lg:block" />
          <Breadcrumb />
          <div className="flex-1" />
          {access.isSuper || (access.actorOrgIds && access.actorOrgIds.length > 1) ? (
            <InstitutionSwitcher onSwitch={switchPartner} allowedIds={access.actorOrgIds ?? undefined} />
          ) : (
            <Badge variant="secondary" className="h-9 gap-1.5 px-3 text-sm">
              <ShieldCheck className="h-3.5 w-3.5" />
              {institutions.find((i) => i.id === activeInstitutionId)?.name}
            </Badge>
          )}
          <ActingAsSwitcher />
          <div className="hidden h-10 w-px bg-border xl:block" />
          <div className="hidden flex-col gap-1 lg:flex">
            <span className="px-2 text-[9px] font-semibold uppercase tracking-widest text-muted-foreground">Campus</span>
            <CampusSwitcher />
          </div>
          <div className="hidden flex-col gap-1 lg:flex">
            <span className="px-2 text-[9px] font-semibold uppercase tracking-widest text-muted-foreground">Academic term</span>
            <SemesterSelector className="h-9" />
          </div>
          <Link to="/ops/settings">
            <Button variant="ghost" size="icon" aria-label="Settings">
              <Settings2 className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </header>

      <PartnerLock />
      <OpsMobileNav />

      {access.actorOrgIds && access.actorOrgIds.length === 0 ? (
        <div className="mx-auto flex max-w-md flex-col items-center p-16 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted"><Lock className="h-5 w-5" /></div>
          <h2 className="mt-4 text-lg font-semibold">No active organisation assigned</h2>
          <p className="mt-1 text-sm text-muted-foreground">Ask your Super Admin to assign you to an active organisation.</p>
        </div>
      ) : (
      <div className="flex flex-1 items-start">
        <OpsSidebar collapsed={collapsed} onToggle={() => setCollapsed((c) => !c)} />
        <main className="min-w-0 flex-1 bg-background">
          <GuardedOutlet />
        </main>
      </div>
      )}

      {switchingTo && destination && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-background/70 px-6 backdrop-blur-xl"
          role="status"
          aria-live="polite"
          aria-label={`Switching to ${destination.name}`}
        >
          <div className="flex max-w-md animate-fade-in flex-col items-center text-center motion-reduce:animate-none">
            <div
              className="flex h-20 w-20 items-center justify-center rounded-2xl text-xl font-bold text-primary-foreground shadow-[var(--shadow-glow)]"
              style={{ backgroundColor: destination.brandAccent }}
            >
              {destination.logoText}
            </div>
            <p className="mt-6 text-xs font-bold uppercase tracking-widest text-primary">Switching partner workspace</p>
            <h2 className="mt-2 text-2xl font-semibold text-foreground">{destination.name}</h2>
            {destination.code && <p className="mt-1 text-sm font-medium text-muted-foreground">{destination.code}</p>}
            <LoaderCircle className="mt-6 h-6 w-6 animate-spin text-primary motion-reduce:animate-none" aria-hidden="true" />
            <p className="mt-3 text-sm text-muted-foreground">Preparing this partner’s campuses, terms and content…</p>
          </div>
        </div>
      )}
    </div>
  );
}
