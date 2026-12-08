import { useEffect, useState, type ReactNode } from "react";
import { ChevronsUpDown, X } from "lucide-react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { INACTIVE_TAG, isActive, type StoreData, type Program } from "@/data/mockStore";
import { cn } from "@/lib/utils";

export type ProgramFormValues = {
  name: string;
  code: string;
  degreeType: Program["degreeType"];
  durationYears: string;
  totalCredits: string;
  campusIds: string[];
  schoolIds: string[];
  departmentIds: string[];
};

type TaggedOption = { value: string; label: string; tags: string[]; /** Tags of deactivated campuses/institutes. */ muted?: string[]; inactive?: boolean };

export function TaggedMultiSelect({
  label, options, value, onChange, placeholder, emptyHint,
}: {
  label: string;
  options: TaggedOption[];
  value: string[];
  onChange: (next: string[]) => void;
  placeholder: string;
  emptyHint: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="grid gap-1.5">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button type="button" variant="outline" className="justify-between font-normal" aria-label={label}>
            <span className="truncate text-sm">
              {value.length ? `${value.length} selected` : placeholder}
            </span>
            <ChevronsUpDown className="h-4 w-4 opacity-60" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-2" align="start">
          <div className="max-h-64 space-y-1 overflow-y-auto">
            {options.length === 0 && (
              <div className="px-2 py-3 text-xs text-muted-foreground">{emptyHint}</div>
            )}
            {options.map((o) => {
              const checked = value.includes(o.value);
              return (
                <label key={o.value} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted/60">
                  <Checkbox
                    checked={checked}
                    onCheckedChange={(c) => onChange(c ? [...value, o.value] : value.filter((x) => x !== o.value))}
                    aria-label={o.label}
                  />
                  <span className={cn("min-w-0 flex-1 truncate", o.inactive && INACTIVE_TAG)}>{o.label}</span>
                  <span className="flex shrink-0 gap-1">
                    {o.tags.map((t) => (
                      <Badge key={t} variant="outline" className={cn("px-1.5 py-0 text-[10px]", o.muted?.includes(t) && INACTIVE_TAG)}>{t}</Badge>
                    ))}
                  </span>
                </label>
              );
            })}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}

export function RemovableTag({ label, onRemove, muted }: { label: string; onRemove: () => void; muted?: boolean }) {
  return (
    <Badge variant="secondary" className="gap-1 pr-1">
      <span className={cn(muted && INACTIVE_TAG)} title={muted ? "Deactivated" : undefined}>{label}</span>
      <button type="button" className="rounded-full p-0.5 hover:bg-muted" aria-label={`Remove ${label}`} onClick={onRemove}>
        <X className="h-3 w-3" />
      </button>
    </Badge>
  );
}

export function ProgramDialog({
  title, data, initial, trigger, open, onOpenChange, onSubmit,
}: {
  title: string;
  data: StoreData;
  initial: ProgramFormValues;
  trigger?: ReactNode;
  open?: boolean;
  onOpenChange?: (o: boolean) => void;
  onSubmit: (v: ProgramFormValues) => void;
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = open ?? internalOpen;
  const setOpen = onOpenChange ?? setInternalOpen;
  const [v, setV] = useState<ProgramFormValues>(initial);

  useEffect(() => {
    if (isOpen) setV(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const campus = (id?: string) => data.campuses.find((c) => c.id === id);
  const school = (id?: string) => data.schools.find((s) => s.id === id);
  const campusTag = (id?: string) => campus(id)?.code || campus(id)?.name || "";
  const schoolTag = (id?: string) => school(id)?.name ?? "";
  const campusOff = (id?: string) => (campus(id) && !isActive(campus(id)) ? [campusTag(id)] : []);
  const schoolOff = (id?: string) => (school(id) && !isActive(school(id)) ? [schoolTag(id)] : []);

  // Cascade: removing a parent drops its children.
  const setCampuses = (campusIds: string[]) =>
    setV((p) => {
      const schoolIds = p.schoolIds.filter((sid) => campusIds.includes(school(sid)?.campusId ?? ""));
      const departmentIds = p.departmentIds.filter((did) =>
        schoolIds.includes(data.departments.find((d) => d.id === did)?.schoolId ?? ""),
      );
      return { ...p, campusIds, schoolIds, departmentIds };
    });
  const setSchools = (schoolIds: string[]) =>
    setV((p) => ({
      ...p,
      schoolIds,
      departmentIds: p.departmentIds.filter((did) =>
        schoolIds.includes(data.departments.find((d) => d.id === did)?.schoolId ?? ""),
      ),
    }));
  const setDepts = (departmentIds: string[]) => setV((p) => ({ ...p, departmentIds }));

  const campusOptions: TaggedOption[] = data.campuses.map((c) => ({ value: c.id, label: c.name, tags: [c.code], muted: isActive(c) ? [] : [c.code], inactive: !isActive(c) }));
  const schoolOptions: TaggedOption[] = data.schools
    .filter((s) => v.campusIds.includes(s.campusId ?? ""))
    .map((s) => ({ value: s.id, label: s.name, tags: [campusTag(s.campusId)].filter(Boolean), muted: campusOff(s.campusId), inactive: !isActive(s) }));
  const deptOptions: TaggedOption[] = data.departments
    .filter((d) => v.schoolIds.includes(d.schoolId))
    .map((d) => {
      const s = school(d.schoolId);
      return { value: d.id, label: d.name, tags: [campusTag(s?.campusId), schoolTag(d.schoolId)].filter(Boolean), muted: [...campusOff(s?.campusId), ...schoolOff(d.schoolId)] };
    });

  const valid = v.name.trim() && v.code.trim() && v.campusIds.length && v.schoolIds.length && v.departmentIds.length;

  return (
    <Dialog open={isOpen} onOpenChange={setOpen}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>

        <Accordion type="multiple" defaultValue={["details", "assign"]} className="w-full">
          <AccordionItem value="details">
            <AccordionTrigger>Program details</AccordionTrigger>
            <AccordionContent>
              <div className="grid gap-3 px-1">
                <div className="grid gap-1.5">
                  <Label className="text-xs text-muted-foreground">Program name</Label>
                  <Input value={v.name} placeholder="B.Tech — Computer Science" onChange={(e) => setV((p) => ({ ...p, name: e.target.value }))} />
                </div>
                <div className="grid gap-1.5">
                  <Label className="text-xs text-muted-foreground">Program code</Label>
                  <Input value={v.code} placeholder="BT-CSE" onChange={(e) => setV((p) => ({ ...p, code: e.target.value }))} />
                </div>
                <div className="grid gap-1.5">
                  <Label className="text-xs text-muted-foreground">Degree type</Label>
                  <Select value={v.degreeType} onValueChange={(x) => setV((p) => ({ ...p, degreeType: x as Program["degreeType"] }))}>
                    <SelectTrigger><SelectValue placeholder="Select degree type" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="UG">Undergraduate</SelectItem>
                      <SelectItem value="PG">Postgraduate</SelectItem>
                      <SelectItem value="Diploma">Diploma</SelectItem>
                      <SelectItem value="PhD">Doctoral</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-1.5">
                    <Label className="text-xs text-muted-foreground">Duration (years)</Label>
                    <Input type="number" value={v.durationYears} onChange={(e) => setV((p) => ({ ...p, durationYears: e.target.value }))} />
                  </div>
                  <div className="grid gap-1.5">
                    <Label className="text-xs text-muted-foreground">Total credits</Label>
                    <Input type="number" value={v.totalCredits} onChange={(e) => setV((p) => ({ ...p, totalCredits: e.target.value }))} />
                  </div>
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
              </div>
            </AccordionContent>
          </AccordionItem>
        </Accordion>

        {v.campusIds.length > 0 && (
          <div className="grid gap-2">
            {v.campusIds.map((cid, i) => {
              const schools = v.schoolIds.filter((sid) => school(sid)?.campusId === cid);
              const depts = v.departmentIds.filter((did) => schools.includes(data.departments.find((d) => d.id === did)?.schoolId ?? ""));
              return (
                <div key={cid} className="rounded-lg border bg-muted/30 p-3 text-sm">
                  <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Set {i + 1}</div>
                  <div className="grid gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="w-24 shrink-0 text-xs text-muted-foreground">Campus</span>
                      <RemovableTag label={campus(cid)?.name ?? cid} muted={!isActive(campus(cid))} onRemove={() => setCampuses(v.campusIds.filter((x) => x !== cid))} />
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="w-24 shrink-0 text-xs text-muted-foreground">Institutes</span>
                      {schools.length ? schools.map((sid) => (
                        <RemovableTag key={sid} label={schoolTag(sid)} muted={!isActive(school(sid))} onRemove={() => setSchools(v.schoolIds.filter((x) => x !== sid))} />
                      )) : <span className="text-xs text-muted-foreground">None yet</span>}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="w-24 shrink-0 text-xs text-muted-foreground">Departments</span>
                      {depts.length ? depts.map((did) => (
                        <RemovableTag key={did} label={data.departments.find((d) => d.id === did)?.name ?? did} onRemove={() => setDepts(v.departmentIds.filter((x) => x !== did))} />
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
          <Button
            disabled={!valid}
            onClick={() => {
              onSubmit(v);
              setOpen(false);
            }}
          >
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
