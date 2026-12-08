import { useMemo, useState } from "react";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { X } from "lucide-react";
import { useStore } from "@/data/mockStore";
import type { AdminUser, StoreData } from "@/data/mockStore";

export type DeanScope = {
  schoolId: string;
  deptId: string;
  facultyId: string;
};

export const emptyScope: DeanScope = { schoolId: "all", deptId: "all", facultyId: "all" };

export function useDeanScopeState(initial?: Partial<DeanScope>) {
  const [scope, setScopeRaw] = useState<DeanScope>({ ...emptyScope, ...initial });
  const setScope = (next: Partial<DeanScope>) => {
    setScopeRaw((prev) => {
      const merged = { ...prev, ...next };
      if (next.schoolId !== undefined && next.schoolId !== prev.schoolId) {
        merged.deptId = "all";
        merged.facultyId = "all";
      }
      if (next.deptId !== undefined && next.deptId !== prev.deptId) {
        merged.facultyId = "all";
      }
      return merged;
    });
  };
  return { scope, setScope, resetScope: () => setScopeRaw(emptyScope) };
}

export function scopedDepartments(
  user: AdminUser, data: StoreData, scope: DeanScope,
) {
  const deanDepIds = new Set(user.assignments.departmentIds ?? []);
  const deanSchoolIds = new Set(user.assignments.schoolIds ?? []);
  return data.departments.filter((d) => {
    if (!deanDepIds.has(d.id) && !deanSchoolIds.has(d.schoolId)) return false;
    if (scope.schoolId !== "all" && d.schoolId !== scope.schoolId) return false;
    return true;
  });
}

export function scopedDepartmentIds(
  user: AdminUser, data: StoreData, scope: DeanScope,
): string[] {
  const list = scopedDepartments(user, data, scope);
  if (scope.deptId !== "all") return list.filter((d) => d.id === scope.deptId).map((d) => d.id);
  return list.map((d) => d.id);
}

export function scopedSubjectIds(
  user: AdminUser, data: StoreData, scope: DeanScope,
): string[] {
  const depSet = new Set(scopedDepartmentIds(user, data, scope));
  return data.subjects
    .filter((s) => depSet.has(s.departmentId))
    .filter((s) => scope.facultyId === "all" || (s.facultyIds ?? []).includes(scope.facultyId))
    .map((s) => s.id);
}

export function scopedFacultyUsers(
  user: AdminUser, data: StoreData, scope: DeanScope,
) {
  const depSet = new Set(scopedDepartmentIds(user, data, scope));
  const facIds = new Set(
    data.subjects
      .filter((s) => depSet.has(s.departmentId))
      .flatMap((s) => s.facultyIds ?? (s.facultyId ? [s.facultyId] : [])),
  );
  return data.users.filter((u) => u.role === "faculty" && facIds.has(u.id));
}

export function scopedStudents(
  user: AdminUser, data: StoreData, scope: DeanScope,
) {
  const depSet = new Set(scopedDepartmentIds(user, data, scope));
  const subSet = new Set(scopedSubjectIds(user, data, scope));
  return data.students.filter(
    (s) => depSet.has(s.departmentId) && s.enrolledSubjectIds.some((id) => subSet.has(id)),
  );
}

export function DeanScopeFilters({
  scope, setScope, compact = false,
}: { scope: DeanScope; setScope: (next: Partial<DeanScope>) => void; compact?: boolean }) {
  const { data, currentUser } = useStore();
  if (currentUser.role !== "dean") return null;

  const deanSchools = useMemo(() => {
    const ids = new Set(currentUser.assignments.schoolIds ?? []);
    return data.schools.filter((s) => ids.has(s.id));
  }, [data.schools, currentUser]);

  const deps = useMemo(
    () => scopedDepartments(currentUser, data, { ...scope, deptId: "all", facultyId: "all" }),
    [data, currentUser, scope.schoolId],
  );

  const facs = useMemo(
    () => scopedFacultyUsers(currentUser, data, { ...scope, facultyId: "all" }),
    [data, currentUser, scope.schoolId, scope.deptId],
  );

  const w = compact ? "w-40" : "w-48";
  const isFiltered = scope.schoolId !== "all" || scope.deptId !== "all" || scope.facultyId !== "all";

  return (
    <div className="flex flex-wrap items-center gap-2">
      {deanSchools.length > 1 && (
        <Select value={scope.schoolId} onValueChange={(v) => setScope({ schoolId: v })}>
          <SelectTrigger className={w}><SelectValue placeholder="All schools" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All schools</SelectItem>
            {deanSchools.map((s) => (
              <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
      <Select value={scope.deptId} onValueChange={(v) => setScope({ deptId: v })}>
        <SelectTrigger className={w}><SelectValue placeholder="All departments" /></SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All departments</SelectItem>
          {deps.map((d) => (
            <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      {facs.length > 1 && (
        <Select value={scope.facultyId} onValueChange={(v) => setScope({ facultyId: v })}>
          <SelectTrigger className={w}><SelectValue placeholder="All faculty" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All faculty</SelectItem>
            {facs.map((f) => (
              <SelectItem key={f.id} value={f.id}>{f.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
      {isFiltered && (
        <Button
          variant="ghost" size="sm" className="gap-1"
          onClick={() => setScope({ schoolId: "all", deptId: "all", facultyId: "all" })}
        >
          <X className="h-3 w-3" /> Clear scope
        </Button>
      )}
    </div>
  );
}

export function scopeLabel(
  user: AdminUser, data: StoreData, scope: DeanScope,
): string {
  const parts: string[] = [];
  if (scope.schoolId !== "all") {
    parts.push(data.schools.find((s) => s.id === scope.schoolId)?.name ?? scope.schoolId);
  } else {
    parts.push("All schools");
  }
  if (scope.deptId !== "all") {
    parts.push(data.departments.find((d) => d.id === scope.deptId)?.name ?? scope.deptId);
  }
  if (scope.facultyId !== "all") {
    parts.push(data.users.find((u) => u.id === scope.facultyId)?.name ?? scope.facultyId);
  }
  return parts.join(" · ");
}
