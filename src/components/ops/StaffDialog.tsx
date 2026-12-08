import { useEffect, useState, type ReactNode } from "react";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TaggedMultiSelect, RemovableTag } from "@/components/ops/ProgramDialog";
import type { Role } from "@/data/mockStore";

export type StaffValues = {
  name: string;
  email: string;
  /** Always "faculty" for new people — HoD/Dean come from being assigned a post. */
  role: Role;
  /** Real-world title, captured for reference only (e.g. Assistant Professor). */
  designation: string;
  /** Campuses the person works at — a teacher can span several. */
  campusIds: string[];
  schoolIds: string[];
  departmentIds: string[];
  /** Programs the person is mapped to — must belong to the picked departments. */
  programIds: string[];
};

/** Names for 1–2 entries, a count beyond that, and a fallback when empty. */
export function listLabel(
  ids: string[],
  all: { id: string; name: string }[],
  noun: string,
  empty: string,
): string {
  const names = ids.map((id) => all.find((a) => a.id === id)?.name).filter(Boolean) as string[];
  if (names.length === 0) return empty;
  if (names.length <= 2) return names.join(", ");
  return `${names.length} ${noun}`;
}

/** Full comma list, for a title tooltip. */
export function listTitle(ids: string[], all: { id: string; name: string }[]): string {
  return ids.map((id) => all.find((a) => a.id === id)?.name).filter(Boolean).join(", ");
}

/**
 * Create / edit form for a staff member, laid out like the program form:
 * a "Staff details" accordion, a "Campus, institute & department" accordion
 * with cascading tagged multi-selects, and per-campus set cards whose tags
 * can be removed with an X. Removing a parent drops its children.
 */
export function StaffDialog({
  title,
  trigger,
  open,
  onOpenChange,
  initial,
  campuses,
  schools,
  departments,
  programs = [],
  subjects = [],
  onSubmit,
}: {
  title: string;
  trigger?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  initial?: Partial<StaffValues>;
  campuses: { id: string; name: string; code: string; active?: boolean }[];
  schools: { id: string; name: string; campusId?: string; active?: boolean }[];
  departments: { id: string; name: string; schoolId: string }[];
  /** All programs — the ones under the picked departments are listed for reference. */
  programs?: { id: string; name: string; code: string; departmentId: string; departmentIds?: string[] }[];
  /** All subjects — the ones under the picked departments/programs are listed for reference. */
  subjects?: { id: string; code: string; name: string; departmentId: string }[];
  onSubmit: (values: StaffValues) => void;
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = open ?? internalOpen;
  const setOpen = onOpenChange ?? setInternalOpen;

  const blank: StaffValues = {
    name: "", email: "", role: "faculty", designation: "",
    campusIds: [], schoolIds: [], departmentIds: [], programIds: [],
  };
  const [v, setV] = useState<StaffValues>({ ...blank, ...initial });

  // Re-seed whenever the dialog opens so edits always start from current data.
  useEffect(() => {
    if (isOpen) setV({ ...blank, ...initial });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const school = (id?: string) => schools.find((s) => s.id === id);
  const campus = (id?: string) => campuses.find((c) => c.id === id);
  const campusTag = (id?: string) => campus(id)?.code || campus(id)?.name || "";
  const campusOff = (id?: string) => (campus(id) && campus(id)?.active === false ? [campusTag(id)] : []);
  const schoolOff = (id?: string) => (school(id) && school(id)?.active === false ? [school(id)?.name ?? ""] : []);

  // Programs must belong to the departments still picked.
  const keepPrograms = (programIds: string[], departmentIds: string[]) =>
    programIds.filter((pid) => {
      const p = programs.find((x) => x.id === pid);
      return !!p && (departmentIds.includes(p.departmentId) || (p.departmentIds ?? []).some((d) => departmentIds.includes(d)));
    });

  // Cascade: removing a parent drops its children.
  const setCampuses = (campusIds: string[]) =>
    setV((p) => {
      const schoolIds = p.schoolIds.filter((sid) => campusIds.includes(school(sid)?.campusId ?? ""));
      const departmentIds = p.departmentIds.filter((did) =>
        schoolIds.includes(departments.find((d) => d.id === did)?.schoolId ?? ""),
      );
      return { ...p, campusIds, schoolIds, departmentIds, programIds: keepPrograms(p.programIds, departmentIds) };
    });
  const setSchools = (schoolIds: string[]) =>
    setV((p) => {
      const departmentIds = p.departmentIds.filter((did) =>
        schoolIds.includes(departments.find((d) => d.id === did)?.schoolId ?? ""),
      );
      return { ...p, schoolIds, departmentIds, programIds: keepPrograms(p.programIds, departmentIds) };
    });
  const setDepts = (departmentIds: string[]) =>
    setV((p) => ({ ...p, departmentIds, programIds: keepPrograms(p.programIds, departmentIds) }));

  const campusOptions = campuses.map((c) => ({ value: c.id, label: c.name, tags: [c.code], muted: c.active === false ? [c.code] : [], inactive: c.active === false }));
  const schoolOptions = schools
    .filter((s) => v.campusIds.includes(s.campusId ?? ""))
    .map((s) => ({ value: s.id, label: s.name, tags: [campusTag(s.campusId)].filter(Boolean), muted: campusOff(s.campusId), inactive: s.active === false }));
  const deptOptions = departments
    .filter((d) => v.schoolIds.includes(d.schoolId))
    .map((d) => ({
      value: d.id,
      label: d.name,
      tags: [campusTag(school(d.schoolId)?.campusId), school(d.schoolId)?.name ?? ""].filter(Boolean),
      muted: [...campusOff(school(d.schoolId)?.campusId), ...schoolOff(d.schoolId)],
    }));

  const programOptions = programs
    .filter((p) => v.departmentIds.includes(p.departmentId) || (p.departmentIds ?? []).some((d) => v.departmentIds.includes(d)))
    .map((p) => ({
      value: p.id,
      label: p.name,
      tags: [departments.find((d) => d.id === p.departmentId)?.name ?? ""].filter(Boolean),
    }));

  // Subjects of the picked departments; when programs are picked, narrow to
  // the departments those programs belong to.
  const programDeptIds = new Set(
    v.programIds.flatMap((pid) => {
      const p = programs.find((x) => x.id === pid);
      return p ? [p.departmentId, ...(p.departmentIds ?? [])] : [];
    }),
  );
  const visibleSubjects = subjects.filter((s) => {
    if (!v.departmentIds.includes(s.departmentId)) return false;
    if (v.programIds.length > 0 && !programDeptIds.has(s.departmentId)) return false;
    return true;
  });

  const valid = v.name.trim() && v.email.trim();

  const submit = () => {
    if (!valid) return;
    // Keep campuses in step with the institutes actually picked.
    const implied = v.schoolIds
      .map((id) => school(id)?.campusId)
      .filter(Boolean) as string[];
    onSubmit({
      ...v,
      campusIds: [...new Set([...v.campusIds, ...implied])],
      name: v.name.trim(),
      email: v.email.trim(),
      designation: v.designation.trim(),
      // Never set from this form — the role follows the post a person holds.
      role: initial?.role ?? "faculty",
    });
    setOpen(false);
  };

  return (
    <Dialog open={isOpen} onOpenChange={setOpen}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>

        <Accordion type="multiple" defaultValue={["details", "assign"]} className="w-full">
          <AccordionItem value="details">
            <AccordionTrigger>Staff details</AccordionTrigger>
            <AccordionContent>
              <div className="grid gap-3 px-1">
                <div className="grid gap-1.5">
                  <Label className="text-xs text-muted-foreground">Full name</Label>
                  <Input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} />
                </div>
                <div className="grid gap-1.5">
                  <Label className="text-xs text-muted-foreground">Email</Label>
                  <Input type="email" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} />
                </div>
                <div className="grid gap-1.5">
                  <Label className="text-xs text-muted-foreground">Designation</Label>
                  <Input
                    value={v.designation}
                    placeholder="e.g. Assistant Professor"
                    onChange={(e) => setV({ ...v, designation: e.target.value })}
                  />
                  <p className="text-[11px] text-muted-foreground">
                    The title used at your institution. Head of Department and Dean are set when you
                    assign someone to that post on the Department or Institute page.
                  </p>
                </div>
              </div>
            </AccordionContent>
          </AccordionItem>

          <AccordionItem value="assign">
            <AccordionTrigger>Campus, institute &amp; department</AccordionTrigger>
            <AccordionContent>
              <div className="grid gap-3 px-1">
                <TaggedMultiSelect label="Campuses" options={campusOptions} value={v.campusIds} onChange={setCampuses} placeholder="Select campuses" emptyHint="No campuses yet." />
                <TaggedMultiSelect label="Institutes" options={schoolOptions} value={v.schoolIds} onChange={setSchools} placeholder="Select institutes" emptyHint="Pick a campus first." />
                <TaggedMultiSelect label="Departments" options={deptOptions} value={v.departmentIds} onChange={setDepts} placeholder="Select departments" emptyHint="Pick an institute first." />
                <TaggedMultiSelect
                  label="Programs"
                  options={programOptions}
                  value={v.programIds}
                  onChange={(programIds) => setV((p) => ({ ...p, programIds }))}
                  placeholder="Select programs"
                  emptyHint="Pick a department first."
                />
                <div className="grid gap-1.5">
                  <Label className="text-xs text-muted-foreground">Subjects</Label>
                  {v.departmentIds.length === 0 ? (
                    <p className="text-xs text-muted-foreground">Pick a department first.</p>
                  ) : visibleSubjects.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No subjects under the selected departments and programs.</p>
                  ) : (
                    <ul className="grid gap-1 rounded-md border p-2 text-sm">
                      {visibleSubjects.map((s) => (
                        <li key={s.id} className="flex items-center justify-between gap-2">
                          <span className="truncate">{s.name}</span>
                          <span className="shrink-0 text-xs text-muted-foreground">
                            {s.code} · {departments.find((d) => d.id === s.departmentId)?.name ?? ""}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="text-[11px] text-muted-foreground">
                    All subjects under the selected departments{v.programIds.length > 0 ? " and programs" : ""}.
                  </p>
                </div>
              </div>
            </AccordionContent>
          </AccordionItem>
        </Accordion>

        {v.campusIds.length > 0 && (
          <div className="grid gap-2">
            {v.campusIds.map((cid, i) => {
              const campusSchools = v.schoolIds.filter((sid) => school(sid)?.campusId === cid);
              const campusDepts = v.departmentIds.filter((did) =>
                campusSchools.includes(departments.find((d) => d.id === did)?.schoolId ?? ""),
              );
              return (
                <div key={cid} className="rounded-lg border bg-muted/30 p-3 text-sm">
                  <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Set {i + 1}</div>
                  <div className="grid gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="w-24 shrink-0 text-xs text-muted-foreground">Campus</span>
                      <RemovableTag label={campus(cid)?.name ?? cid} muted={campus(cid)?.active === false} onRemove={() => setCampuses(v.campusIds.filter((x) => x !== cid))} />
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="w-24 shrink-0 text-xs text-muted-foreground">Institutes</span>
                      {campusSchools.length ? campusSchools.map((sid) => (
                        <RemovableTag key={sid} label={school(sid)?.name ?? sid} muted={school(sid)?.active === false} onRemove={() => setSchools(v.schoolIds.filter((x) => x !== sid))} />
                      )) : <span className="text-xs text-muted-foreground">None yet</span>}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="w-24 shrink-0 text-xs text-muted-foreground">Departments</span>
                      {campusDepts.length ? campusDepts.map((did) => (
                        <RemovableTag key={did} label={departments.find((d) => d.id === did)?.name ?? did} onRemove={() => setDepts(v.departmentIds.filter((x) => x !== did))} />
                      )) : <span className="text-xs text-muted-foreground">None yet</span>}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
          <Button disabled={!valid} onClick={submit}>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
