import { INACTIVE_TAG as __OFF } from "@/data/mockStore";
import { createFileRoute, Link, useParams, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, Pencil, Trash2, Layers, Building2, Save, GraduationCap } from "lucide-react";
import { PageHeader, SectionCard, Kpi } from "@/components/admin/common";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { RecentActivityButton } from "@/components/ops/ActivityDialog";
import { StaffDialog } from "@/components/ops/StaffDialog";
import { RoleTag } from "@/components/ops/staff-role";
import { campusOfDepartment, useStore } from "@/data/mockStore";
import { ConfirmDelete, dependentLabel } from "@/components/ops/ops-ui";
import { describeDeletion } from "@/lib/ops/deletion";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/ops/faculty/$facultyId")({
  head: () => ({
    meta: [
      { title: "Staff detail — Operations Admin" },
      { name: "description", content: "Assign subjects to a faculty member and review their teaching load." },
      { property: "og:title", content: "Staff detail — Operations Admin" },
      { property: "og:description", content: "Faculty profile and subject assignments." },
    ],
  }),
  component: FacultyDetail,
});

function FacultyDetail() {
  const { facultyId } = useParams({ from: "/ops/faculty/$facultyId" });
  const navigate = useNavigate();
  const { data, partnerData, updateAssignments, saveFaculty, deleteFaculty } = useStore();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const user = data.users.find((u) => u.id === facultyId);
  const [draftSchoolIds, setDraftSchoolIds] = useState<string[]>(user?.assignments.schoolIds ?? []);
  const [draftDeptIds, setDraftDeptIds] = useState<string[]>(user?.assignments.departmentIds ?? []);
  const [draftProgramIds, setDraftProgramIds] = useState<string[]>(user?.assignments.programIds ?? []);
  const [draftSubjectIds, setDraftSubjectIds] = useState<string[]>(user?.assignments.subjectIds ?? []);
  const [justSaved, setJustSaved] = useState(false);

  // Drafts resync whenever the saved assignments change (after Save or the Edit dialog).
  useEffect(() => {
    if (!user) return;
    setDraftSchoolIds(user.assignments.schoolIds ?? []);
    setDraftDeptIds(user.assignments.departmentIds ?? []);
    setDraftProgramIds(user.assignments.programIds ?? []);
    setDraftSubjectIds(user.assignments.subjectIds ?? []);
  }, [user?.assignments]);

  if (!user) {
    return <div className="mx-auto max-w-7xl px-6 py-8 text-sm text-muted-foreground">Staff member not found.</div>;
  }

  const delReport = describeDeletion(data, "faculty", facultyId);
  const deptIds = draftDeptIds;
  const schoolIds = draftSchoolIds;
  const scopeSubjects = data.subjects.filter((s) => deptIds.includes(s.departmentId));
  const assigned = draftSubjectIds;
  const students = data.students.filter((s) => s.enrolledSubjectIds.some((id) => assigned.includes(id)));
  const ownedSubjects = data.subjects.filter((s) => (s.facultyIds ?? []).includes(user.id));
  const batchTeaching = data.subjectBatchTeaching.filter((t) => t.facultyIds.includes(user.id));
  const myInstitutes = partnerData.schools.filter((s) => schoolIds.includes(s.id));
  const campusIds = [
    ...new Set([
      ...(user.assignments.campusIds ?? []),
      ...myInstitutes.map((s) => s.campusId).filter(Boolean) as string[],
      ...deptIds.map((id) => campusOfDepartment(partnerData, id)?.id).filter(Boolean) as string[],
    ]),
  ];
  const myCampuses = partnerData.campuses.filter((c) => campusIds.includes(c.id));

  const toggle = (subjectId: string, on: boolean) =>
    setDraftSubjectIds(on ? [...assigned, subjectId] : assigned.filter((id) => id !== subjectId));

  // Programs must belong to a department still picked.
  const keepPrograms = (programIds: string[], depts: string[]) =>
    programIds.filter((pid) => {
      const p = partnerData.programs.find((x) => x.id === pid);
      return !!p && (depts.includes(p.departmentId) || (p.departmentIds ?? []).some((d) => depts.includes(d)));
    });

  const toggleProgram = (programId: string, on: boolean) =>
    setDraftProgramIds(on ? [...draftProgramIds, programId] : draftProgramIds.filter((id) => id !== programId));

  const toggleDept = (departmentId: string, on: boolean) => {
    const nextDepts = on ? [...deptIds, departmentId] : deptIds.filter((id) => id !== departmentId);
    setDraftDeptIds(nextDepts);
    // Programs of a removed department drop off with it.
    setDraftProgramIds(keepPrograms(draftProgramIds, nextDepts));
  };

  const toggleSchool = (sid: string, on: boolean) => {
    const nextSchools = on ? [...schoolIds, sid] : schoolIds.filter((id) => id !== sid);
    setDraftSchoolIds(nextSchools);
    // Departments outside the remaining institutes drop off with it.
    const nextDepts = deptIds.filter((id) =>
      nextSchools.includes(data.departments.find((d) => d.id === id)?.schoolId ?? ""),
    );
    setDraftDeptIds(nextDepts);
    setDraftProgramIds(keepPrograms(draftProgramIds, nextDepts));
  };

  const baseSchoolIds = user.assignments.schoolIds ?? [];
  const baseDeptIds = user.assignments.departmentIds ?? [];
  const baseProgramIds = user.assignments.programIds ?? [];
  const baseSubjectIds = user.assignments.subjectIds ?? [];
  const sameSet = (a: string[], b: string[]) =>
    a.length === b.length && [...a].sort().join("|") === [...b].sort().join("|");
  const dirty =
    !sameSet(schoolIds, baseSchoolIds) ||
    !sameSet(deptIds, baseDeptIds) ||
    !sameSet(draftProgramIds, baseProgramIds) ||
    !sameSet(assigned, baseSubjectIds);

  const saveChanges = () => {
    updateAssignments(user.id, {
      schoolIds: draftSchoolIds,
      departmentIds: draftDeptIds,
      programIds: draftProgramIds,
      subjectIds: draftSubjectIds,
    });
    setJustSaved(true);
    window.setTimeout(() => setJustSaved(false), 2500);
  };

  const discard = () => {
    setDraftSchoolIds(baseSchoolIds);
    setDraftDeptIds(baseDeptIds);
    setDraftProgramIds(baseProgramIds);
    setDraftSubjectIds(baseSubjectIds);
  };


  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <div className="mb-4">
        <Link to="/ops/faculty">
          <Button variant="ghost" size="sm" className="gap-2">
            <ArrowLeft className="h-4 w-4" /> All staff
          </Button>
        </Link>
      </div>
      <PageHeader
        title={user.name}
        subtitle={`${user.email}${user.designation ? ` · ${user.designation}` : ""}${
          myCampuses.length ? ` · ${myCampuses.map((c) => c.code).join(", ")}` : ""
        }`}
        action={
          <div className="flex flex-wrap gap-2">
            <RecentActivityButton module="faculty" />
            <Button variant="outline" className="gap-2" onClick={() => setEditing(true)}>
              <Pencil className="h-4 w-4" /> Edit
            </Button>
            <Button variant="outline" className="gap-2" onClick={() => setDeleting(true)}>
              <Trash2 className="h-4 w-4" /> Delete
            </Button>
          </div>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <RoleTag user={user} data={data} withSource />
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-6">
        <Kpi label="Subjects" value={assigned.length} accent="purple" />
        <Kpi label="Students reached" value={students.length} accent="indigo" />
        <Kpi label="Campuses" value={myCampuses.length} accent="coral" />
        <Kpi label="Institutes" value={schoolIds.length} accent="yellow" />
        <Kpi label="Departments" value={deptIds.length} accent="green" />
        <Kpi label="In teaching team" value={ownedSubjects.length} accent="coral" />
      </div>

      <div className="mt-6">
        <SectionCard title="Campuses & institutes" icon={<Building2 className="h-4 w-4" />}>
          <div className="mb-3 flex flex-wrap gap-1.5">
            {myCampuses.length === 0 ? (
              <span className="text-xs text-muted-foreground">No campus yet.</span>
            ) : (
              myCampuses.map((c) => (
                <Badge key={c.id} variant="secondary" className={c.active === false ? __OFF : ""}>{c.name} · {c.code}</Badge>
              ))
            )}
          </div>
          <div className="space-y-4">
            {partnerData.campuses.map((campus) => {
              const campusSchools = partnerData.schools.filter((s) => s.campusId === campus.id);
              if (campusSchools.length === 0) return null;
              return (
                <div key={campus.id}>
                  <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    {campus.name} · {campus.code}
                  </p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {campusSchools.map((s) => (
                      <Label key={s.id} className="flex items-center gap-2 rounded-lg border p-2.5 text-sm">
                        <Checkbox checked={schoolIds.includes(s.id)} onCheckedChange={(v) => toggleSchool(s.id, !!v)} />
                        <span className="flex-1">{s.name}</span>
                      </Label>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            A staff member can work across any number of campuses and institutes. Removing an institute also removes
            its departments below.
          </p>
        </SectionCard>
      </div>

      <div className="mt-6">
        <SectionCard title="Departments" icon={<Layers className="h-4 w-4" />} iconTone="green">
          {myInstitutes.length === 0 ? (
            <p className="text-sm text-muted-foreground">Select an institute above to see its departments.</p>
          ) : (
            <div className="space-y-4">
              {myInstitutes.map((school) => {
                const deps = data.departments.filter((d) => d.schoolId === school.id);
                return (
                  <div key={school.id}>
                    <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">{school.name}</p>
                    {deps.length === 0 ? (
                      <p className="text-sm text-muted-foreground">This institute has no departments yet.</p>
                    ) : (
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {deps.map((d) => (
                          <Label key={d.id} className="flex items-center gap-2 rounded-lg border p-2.5 text-sm">
                            <Checkbox checked={deptIds.includes(d.id)} onCheckedChange={(v) => toggleDept(d.id, !!v)} />
                            <span className="flex-1">{d.name}</span>
                          </Label>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          <p className="mt-2 text-xs text-muted-foreground">
            Departments decide which subjects this person can be assigned to.
          </p>
        </SectionCard>
      </div>

      <div className="mt-6">
        <SectionCard title="Programs" icon={<GraduationCap className="h-4 w-4" />} iconTone="purple">
          {deptIds.length === 0 ? (
            <p className="text-sm text-muted-foreground">Select a department above to see its programs.</p>
          ) : (
            <div className="space-y-4">
              {data.departments
                .filter((d) => deptIds.includes(d.id))
                .map((dept) => {
                  const progs = partnerData.programs.filter(
                    (p) =>
                      p.departmentId === dept.id ||
                      (p.departmentIds ?? []).includes(dept.id),
                  );
                  if (progs.length === 0) return null;
                  return (
                    <div key={dept.id}>
                      <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">{dept.name}</p>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {progs.map((p) => (
                          <Label key={p.id} className="flex items-center gap-2 rounded-lg border p-2.5 text-sm">
                            <Checkbox checked={draftProgramIds.includes(p.id)} onCheckedChange={(v) => toggleProgram(p.id, !!v)} />
                            <span className="flex-1">{p.name}</span>
                          </Label>
                        ))}
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
          <p className="mt-2 text-xs text-muted-foreground">
            Programs come from the departments picked above; removing a department removes its programs too.
          </p>
        </SectionCard>
      </div>


      <div className="mt-6">
        <SectionCard title="Subject assignments">
          <p className="mb-3 text-xs text-muted-foreground">
            Ticking a subject adds this person to its teaching team; unticking removes them.
          </p>
          {scopeSubjects.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Assign a department to this staff member first to see available subjects.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {scopeSubjects.map((s) => (
                <Label key={s.id} className="flex items-center gap-2 rounded-lg border p-2.5 text-sm">
                  <Checkbox checked={assigned.includes(s.id)} onCheckedChange={(v) => toggle(s.id, !!v)} />
                  <span className="flex-1">
                    <span className="font-mono text-xs">{s.code}</span> — {s.name}
                  </span>
                  <Badge variant="secondary">Sem {s.semester}</Badge>
                </Label>
              ))}
            </div>
          )}
        </SectionCard>
      </div>

      <div className="mt-6">
        <SectionCard title={`Batches taught (${batchTeaching.length})`} iconTone="green">
          <ul className="divide-y">
            {batchTeaching.map((t) => {
              const subject = data.subjects.find((s) => s.id === t.subjectId);
              const batch = data.batches.find((b) => b.id === t.batchId);
              if (!subject || !batch) return null;
              return (
                <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                  <span>
                    <span className="font-mono text-xs">{subject.code}</span> — {subject.name}
                  </span>
                  <Link to="/ops/batches/$batchId" params={{ batchId: batch.id }}>
                    <Badge variant="secondary" className="hover:bg-accent-purple-soft">{batch.name} · {batch.year}</Badge>
                  </Link>
                </li>
              );
            })}
            {batchTeaching.length === 0 && (
              <li className="py-3 text-sm text-muted-foreground">
                Not named as a teacher for any specific batch yet. Per-batch teachers are set on the subject or batch page.
              </li>
            )}
          </ul>
        </SectionCard>
      </div>

      <div className="sticky bottom-4 z-10 mt-6 flex justify-end">
        <div
          className={cn(
            "flex items-center gap-2 rounded-xl border bg-background/95 p-2 shadow-lg backdrop-blur transition-opacity",
            dirty ? "opacity-100" : "opacity-70",
          )}
        >
          <span className="px-2 text-xs text-muted-foreground">
            {dirty ? "You have unsaved changes" : justSaved ? "All changes saved" : "No pending changes"}
          </span>
          {dirty && (
            <Button variant="ghost" size="sm" onClick={discard}>
              Discard
            </Button>
          )}
          <Button size="sm" disabled={!dirty} onClick={saveChanges} className="gap-2">
            <Save className="h-4 w-4" />
            {justSaved ? "Saved" : "Save changes"}
          </Button>
        </div>
      </div>

      <StaffDialog
        title="Edit staff member"
        campuses={partnerData.campuses}
        schools={partnerData.schools}
        departments={partnerData.departments}
        programs={partnerData.programs}
        subjects={partnerData.subjects}
        initial={{
          name: user.name,
          email: user.email,
          role: user.role,
          designation: user.designation ?? "",
          campusIds,
          schoolIds,
          departmentIds: deptIds,
          programIds: user.assignments.programIds ?? [],
        }}
        open={editing}
        onOpenChange={setEditing}
        onSubmit={(v) =>
          saveFaculty({
            id: user.id,
            name: v.name,
            email: v.email,
            role: v.role,
            designation: v.designation,
            assignments: {
              ...user.assignments,
              campusIds: v.campusIds,
              schoolIds: v.schoolIds,
              departmentIds: v.departmentIds,
              programIds: v.programIds,
            },
          })
        }
      />


      <ConfirmDelete
        open={deleting}
        onOpenChange={setDeleting}
        entity="Staff member"
        name={user.name}
        dependents={delReport.blocking}
        cascading={delReport.cascading}
        detaching={delReport.detaching}
        blocked={delReport.blocked}
        onConfirm={() => {
          deleteFaculty(user.id);
          setDeleting(false);
          navigate({ to: "/ops/faculty" });
        }}
      />
    </div>
  );
}
