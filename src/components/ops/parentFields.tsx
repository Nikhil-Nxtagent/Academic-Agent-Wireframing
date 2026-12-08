import { useMemo } from "react";
import { useStore, campusOfDepartment, type StoreData } from "@/data/mockStore";
import type { FieldDef, FormValues } from "@/components/ops/ops-ui";

/**
 * Campus → Institute → Department pickers shared by every "new record" dialog.
 *
 * These cascading pickers expose the full parent chain. Records may persist the
 * department alone or both institute and department, depending on their model.
 * Options are always drawn from the whole partner, not the campus
 * currently filtered in the top bar, so a record can be created for any campus.
 */
export function parentFields(d: StoreData, opts?: { departmentLabel?: string }): FieldDef[] {
  const campusOptions = d.campuses.map((c) => ({ value: c.id, label: `${c.name} · ${c.code}` }));
  return [
    {
      key: "campusId",
      label: "Campus",
      type: "select",
      options: campusOptions,
      clears: ["schoolId", "departmentId"],
    },
    {
      key: "schoolId",
      label: "Institute",
      type: "select",
      options: d.schools.map((s) => ({ value: s.id, label: s.name })),
      optionsFor: (v: FormValues) =>
        d.schools
          .filter((s) => !v.campusId || s.campusId === v.campusId)
          .map((s) => ({ value: s.id, label: s.name })),
      clears: ["departmentId"],
    },
    {
      key: "departmentId",
      label: opts?.departmentLabel ?? "Department",
      type: "select",
      options: d.departments.map((x) => ({ value: x.id, label: x.name })),
      optionsFor: (v: FormValues) =>
        d.departments
          .filter((x) => {
            if (v.schoolId) return x.schoolId === v.schoolId;
            if (v.campusId) return d.schools.find((s) => s.id === x.schoolId)?.campusId === v.campusId;
            return true;
          })
          .map((x) => ({ value: x.id, label: x.name })),
    },
  ];
}

/** Campus → Institute pickers only, for records that hang off an institute. */
export function campusSchoolFields(d: StoreData): FieldDef[] {
  return parentFields(d).slice(0, 2).map((f) =>
    f.key === "schoolId" ? { ...f, clears: [] } : f,
  );
}

/** Campus + institute values implied by a department, for seeding an edit form. */
export function parentInitial(d: StoreData, departmentId: string | undefined): FormValues {
  const dept = d.departments.find((x) => x.id === departmentId);
  return {
    campusId: campusOfDepartment(d, departmentId)?.id ?? "",
    schoolId: dept?.schoolId ?? "",
    departmentId: departmentId ?? "",
  };
}

/**
 * Partner-wide data plus the parent pickers, pre-seeded with the campus the
 * admin is currently looking at.
 */
/** Campus + institute values implied by an institute, for seeding an edit form. */
export function schoolInitial(d: StoreData, schoolId: string | undefined): FormValues {
  return {
    campusId: d.schools.find((s) => s.id === schoolId)?.campusId ?? "",
    schoolId: schoolId ?? "",
  };
}

export function useParentPickers(opts?: { departmentLabel?: string }) {
  const { partnerData, activeCampusId } = useStore();
  const fields = useMemo(
    () => parentFields(partnerData, opts),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [partnerData, opts?.departmentLabel],
  );
  const blank: FormValues = { campusId: activeCampusId ?? "", schoolId: "", departmentId: "" };
  return {
    parentData: partnerData,
    parentFields: fields,
    parentBlank: blank,
    parentInitialFor: (departmentId: string | undefined) =>
      departmentId ? parentInitial(partnerData, departmentId) : blank,
  };
}
