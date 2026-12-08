import { useSyncExternalStore } from "react";

/**
 * Super Admin access control (demo, browser-only). Module and sub-module names
 * mirror the Operations Admin sidebar so permissions read the same everywhere.
 */
export type Perm = "view" | "edit" | "create" | "delete";
export type PermSet = Record<Perm, boolean>;

export interface AccessSubModule { key: string; label: string; to: string }
export interface AccessModule { key: string; label: string; subModules: AccessSubModule[] }

export const ACCESS_MODULES: AccessModule[] = [
  {
    key: "partner-setup",
    label: "Organisation setup",
    subModules: [
      { key: "calendar", label: "Academic calendar", to: "/ops/calendar" },
      { key: "campuses", label: "Campuses", to: "/ops/campuses" },
      { key: "institutes", label: "Institutes", to: "/ops/institutes" },
      { key: "departments", label: "Departments", to: "/ops/departments" },
      { key: "programs", label: "Programs", to: "/ops/programs" },
    ],
  },
  {
    key: "learning-setup",
    label: "Learning setup",
    subModules: [
      { key: "faculty", label: "Faculty", to: "/ops/faculty" },
      { key: "subjects", label: "Subjects", to: "/ops/subjects" },
      { key: "batches", label: "Batches", to: "/ops/batches" },
      { key: "assignments", label: "Assignments", to: "/ops/assignments" },
      { key: "students", label: "Students", to: "/ops/students" },
      { key: "tutor", label: "AI Tutor", to: "/ops/tutor" },
    ],
  },
];

export const ALL_SUB_MODULES = ACCESS_MODULES.flatMap((m) => m.subModules);

export interface OrgAssignment {
  institutionId: string;
  /** Keyed by sub-module key. Missing = no access. */
  perms: Record<string, PermSet>;
}

export interface PartnerAdmin {
  id: string;
  name: string;
  email: string;
  phone: string;
  designation?: string;
  active: boolean;
  /** One admin may manage several organisations, each with its own rights. */
  assignments: OrgAssignment[];
  createdAt: string;
}

interface AccessState {
  admins: PartnerAdmin[];
  /** Organisation ids switched off by the Super Admin. */
  inactiveOrgs: string[];
  /** "super" = Super Admin (full access), otherwise a PartnerAdmin id. */
  actingAs: string;
}

const KEY = "access.v1";
const EMPTY: PermSet = { view: false, edit: false, create: false, delete: false };
export const FULL: PermSet = { view: true, edit: true, create: true, delete: true };

let state: AccessState = { admins: [], inactiveOrgs: [], actingAs: "super" };
let loaded = false;
const listeners = new Set<() => void>();

/** Upgrades admins saved before multi-organisation assignments existed. */
function migrate(a: any): PartnerAdmin {
  const assignments: OrgAssignment[] = Array.isArray(a.assignments)
    ? a.assignments
    : a.institutionId ? [{ institutionId: a.institutionId, perms: a.perms ?? {} }] : [];
  return {
    id: a.id, name: a.name ?? "", email: a.email ?? "", phone: a.phone ?? "",
    designation: a.designation, active: a.active ?? true, assignments,
    createdAt: a.createdAt ?? new Date().toISOString(),
  };
}

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      state = {
        actingAs: parsed.actingAs ?? "super",
        inactiveOrgs: parsed.inactiveOrgs ?? [],
        admins: (parsed.admins ?? []).map(migrate),
      };
    }
  } catch {}
}
function set(next: AccessState) {
  state = next;
  try { window.localStorage.setItem(KEY, JSON.stringify(state)); } catch {}
  listeners.forEach((l) => l());
}
function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}
const SERVER: AccessState = { admins: [], inactiveOrgs: [], actingAs: "super" };

/** Organisations an admin can open: assigned and not switched off. */
export function adminOrgIds(a: PartnerAdmin, inactiveOrgs: string[]): string[] {
  return a.assignments.map((x) => x.institutionId).filter((id) => !inactiveOrgs.includes(id));
}

/**
 * Access for the acting admin. Pass the active organisation id so rights are
 * read from that organisation's assignment.
 */
export function useAccess(orgId?: string) {
  const s = useSyncExternalStore(subscribe, () => { load(); return state; }, () => SERVER);
  const actor = s.actingAs === "super" ? null : s.admins.find((a) => a.id === s.actingAs && a.active) ?? null;
  const isSuper = !actor;
  const assignment = actor && orgId ? actor.assignments.find((x) => x.institutionId === orgId) : undefined;

  const permFor = (subKey: string): PermSet => (isSuper ? FULL : assignment?.perms[subKey] ?? EMPTY);
  /** Permission for an /ops pathname; paths outside the two modules are open. */
  const permForPath = (pathname: string): PermSet | null => {
    const sub = ALL_SUB_MODULES.find((m) => pathname === m.to || pathname.startsWith(m.to + "/"));
    if (!sub) return null;
    return permFor(sub.key);
  };

  return {
    admins: s.admins,
    inactiveOrgs: s.inactiveOrgs,
    actingAs: actor ? actor.id : "super",
    actor,
    isSuper,
    actorOrgIds: actor ? adminOrgIds(actor, s.inactiveOrgs) : null,
    permFor,
    permForPath,
    isOrgActive: (id: string) => !s.inactiveOrgs.includes(id),
    setOrgActive: (id: string, on: boolean) =>
      set({
        ...state,
        inactiveOrgs: on ? state.inactiveOrgs.filter((x) => x !== id) : [...new Set([...state.inactiveOrgs, id])],
      }),
    setActingAs: (id: string) => set({ ...state, actingAs: id }),
    saveAdmin: (input: Omit<PartnerAdmin, "id" | "createdAt"> & { id?: string }) => {
      if (input.id) {
        set({ ...state, admins: state.admins.map((a) => (a.id === input.id ? { ...a, ...input, id: a.id } : a)) });
        return input.id;
      }
      const id = `adm_${Math.random().toString(36).slice(2, 9)}`;
      set({ ...state, admins: [...state.admins, { ...input, id, createdAt: new Date().toISOString() }] });
      return id;
    },
    setAdminActive: (id: string, on: boolean) =>
      set({ ...state, admins: state.admins.map((a) => (a.id === id ? { ...a, active: on } : a)) }),
    /** Assign (or update) an admin's rights for one organisation. */
    assign: (adminId: string, institutionId: string, perms: Record<string, PermSet>) =>
      set({
        ...state,
        admins: state.admins.map((a) =>
          a.id !== adminId ? a : {
            ...a,
            assignments: [...a.assignments.filter((x) => x.institutionId !== institutionId), { institutionId, perms }],
          }),
      }),
    unassign: (adminId: string, institutionId: string) =>
      set({
        ...state,
        admins: state.admins.map((a) =>
          a.id !== adminId ? a : { ...a, assignments: a.assignments.filter((x) => x.institutionId !== institutionId) }),
      }),
    /** Drop every assignment to an organisation (used when it is deleted). */
    removeOrg: (institutionId: string) =>
      set({
        ...state,
        inactiveOrgs: state.inactiveOrgs.filter((x) => x !== institutionId),
        admins: state.admins.map((a) => ({ ...a, assignments: a.assignments.filter((x) => x.institutionId !== institutionId) })),
      }),
    deleteAdmin: (id: string) =>
      set({
        ...state,
        admins: state.admins.filter((a) => a.id !== id),
        actingAs: state.actingAs === id ? "super" : state.actingAs,
      }),
  };
}

export function emptyPerms(): Record<string, PermSet> {
  return Object.fromEntries(ALL_SUB_MODULES.map((m) => [m.key, { ...EMPTY }]));
}

/** Default access for a new admin: View on every sub-module. */
export function defaultViewPerms(): Record<string, PermSet> {
  return Object.fromEntries(ALL_SUB_MODULES.map((m) => [m.key, { ...EMPTY, view: true }]));
}

/** Edit implies View and Create; Create/Delete imply View; turning View off clears all. */
export function togglePerm(p: PermSet, which: Perm, on: boolean): PermSet {
  if (which === "view") return on ? { ...p, view: true } : { ...EMPTY };
  if (which === "edit") return on ? { view: true, edit: true, create: true, delete: p.delete } : { ...p, edit: false };
  if (which === "delete") return { ...p, delete: on, view: on ? true : p.view };
  return { ...p, create: on, view: on ? true : p.view };
}

/** Classify a clicked button by its label, for enforcing edit/create rights. */
export function classifyAction(label: string): Perm | null {
  const t = label.trim().toLowerCase();
  if (!t) return null;
  if (/^(\+\s*)?(new|add|create|import|bulk|upload|duplicate)\b/.test(t) || /^\+/.test(t)) return "create";
  if (/^(delete|remove|trash)\b/.test(t)) return "delete";
  if (/^(edit|save|archive|deactivate|activate|update|discard|assign|unassign|move|publish|unpublish|override|set active|make active|reset|rename|change)\b/.test(t)) return "edit";
  return null;
}
