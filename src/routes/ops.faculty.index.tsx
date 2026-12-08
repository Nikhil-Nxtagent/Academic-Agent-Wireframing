import { INACTIVE_TAG as __OFF } from "@/data/mockStore";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Pencil, ChevronRight } from "lucide-react";
import { DeleteRecordButton } from "@/components/ops/DeleteRecordButton";
import { PageHeader, SectionCard } from "@/components/admin/common";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RecentActivityButton } from "@/components/ops/ActivityDialog";
import { StaffDialog, listLabel, listTitle } from "@/components/ops/StaffDialog";
import { RoleTag } from "@/components/ops/staff-role";
import { campusOfDepartment, useStore, type AdminUser } from "@/data/mockStore";
import { NewButton, EmptyRow, Pagination, usePagination } from "@/components/ops/ops-ui";
import { BulkImportActions } from "@/components/ops/import/BulkImportButton";

export const Route = createFileRoute("/ops/faculty/")({
  head: () => ({
    meta: [
      { title: "Faculty Management — Operations Admin" },
      { name: "description", content: "Create faculty, HoD and dean accounts and map them to departments." },
      { property: "og:title", content: "Faculty Management — Operations Admin" },
      { property: "og:description", content: "Manage staff accounts across departments and institutes." },
    ],
  }),
  component: FacultyPage,
});

function FacultyPage() {
  const { data, partnerData, saveFaculty } = useStore();
  const [editing, setEditing] = useState<AdminUser | null>(null);
  const [q, setQ] = useState("");
  const [campusFilter, setCampusFilter] = useState("all");

  // Campuses a person belongs to: explicit picks plus the ones their institutes sit on.
  const campusesOf = (u: AdminUser) => {
    const ids = new Set(u.assignments.campusIds ?? []);
    for (const sid of u.assignments.schoolIds ?? []) {
      const cid = partnerData.schools.find((s) => s.id === sid)?.campusId;
      if (cid) ids.add(cid);
    }
    for (const did of u.assignments.departmentIds ?? []) {
      const cid = campusOfDepartment(partnerData, did)?.id;
      if (cid) ids.add(cid);
    }
    return [...ids];
  };

  const filtered = data.users.filter(
    (u) =>
      (u.name.toLowerCase().includes(q.toLowerCase()) || u.email.toLowerCase().includes(q.toLowerCase())) &&
      (campusFilter === "all" || campusesOf(u).includes(campusFilter)),
  );

  const pg = usePagination(filtered, 25);

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <PageHeader
        title="Faculty Management"
        subtitle="Manage staff accounts across departments and institutes"
        action={
          <div className="flex flex-wrap gap-2">
            <RecentActivityButton module="faculty" />
            <BulkImportActions kind="faculty" to="/ops/faculty/import" />
            <StaffDialog
              title="New staff member"
              trigger={<NewButton label="New staff" />}
              campuses={partnerData.campuses}
              schools={partnerData.schools}
              departments={partnerData.departments}
              programs={partnerData.programs}
              subjects={partnerData.subjects}
              onSubmit={(v) =>
                saveFaculty({
                  name: v.name,
                  email: v.email,
                  role: v.role,
                  designation: v.designation,
                  assignments: { campusIds: v.campusIds, schoolIds: v.schoolIds, departmentIds: v.departmentIds, programIds: v.programIds },
                })
              }
            />
          </div>
        }
      />

      <div className="mb-4 flex flex-wrap gap-2">
        <Input
          className="max-w-sm"
          placeholder="Search by name or email"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <Select value={campusFilter} onValueChange={setCampusFilter}>
          <SelectTrigger className="w-56"><SelectValue placeholder="Filter by campus" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All campuses</SelectItem>
            {partnerData.campuses.map((c) => (
              <SelectItem key={c.id} value={c.id}>{c.name} · {c.code}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <SectionCard title={`Staff (${filtered.length})`}>
        <ul className="divide-y">
          {filtered.map((u) => {
            const schoolIds = u.assignments.schoolIds ?? [];
            const myCampuses = campusesOf(u);
            const deptIds = u.assignments.departmentIds ?? [];
            return (
              <li key={u.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <Link to="/ops/faculty/$facultyId" params={{ facultyId: u.id }} className="font-medium hover:text-accent-purple">
                    {u.name}
                  </Link>
                  {u.designation && (
                    <div className="text-xs text-muted-foreground">{u.designation}</div>
                  )}
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                    <RoleTag user={u} data={data} />
                    <span>{u.email}</span>
                    <span>·</span>
                    {myCampuses.length === 0 ? (
                      <span>No campus</span>
                    ) : (
                      myCampuses.map((cid) => {
                        const c = partnerData.campuses.find((x) => x.id === cid);
                        return (
                          <Badge key={cid} variant="outline" className={`text-[10px] font-normal ${c?.active === false ? __OFF : ""}`}>
                            Campus · {c?.code || c?.name || cid}
                          </Badge>
                        );
                      })
                    )}
                    <span>·</span>
                    <span title={listTitle(schoolIds, data.schools)}>
                      {listLabel(schoolIds, data.schools, "institutes", "No institute")}
                    </span>
                    <span>·</span>
                    <span title={listTitle(deptIds, data.departments)}>
                      {listLabel(deptIds, data.departments, "departments", "No department")}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <Button variant="ghost" size="icon" aria-label="Edit" onClick={() => setEditing(u)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <DeleteRecordButton kind="faculty" id={u.id} />
                  <Link to="/ops/faculty/$facultyId" params={{ facultyId: u.id }}>
                    <Button variant="ghost" size="icon" aria-label="Open">
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
        {filtered.length === 0 && <EmptyRow text="No staff match your search." />}
        <Pagination {...pg} onPageChange={pg.setPage} label="staff" />
      </SectionCard>

      <StaffDialog
        key={editing?.id ?? "none"}
        title="Edit staff member"
        campuses={partnerData.campuses}
        schools={partnerData.schools}
        departments={partnerData.departments}
        programs={partnerData.programs}
        subjects={partnerData.subjects}
        initial={{
          name: editing?.name ?? "",
          email: editing?.email ?? "",
          role: editing?.role ?? "faculty",
          designation: editing?.designation ?? "",
          campusIds: editing ? campusesOf(editing) : [],
          schoolIds: editing?.assignments.schoolIds ?? [],
          departmentIds: editing?.assignments.departmentIds ?? [],
          programIds: editing?.assignments.programIds ?? [],
        }}
        open={!!editing}
        onOpenChange={(o) => !o && setEditing(null)}
        onSubmit={(v) =>
          editing &&
          saveFaculty({
            id: editing.id,
            name: v.name,
            email: v.email,
            role: v.role,
            designation: v.designation,
            assignments: {
              ...editing.assignments,
              campusIds: v.campusIds,
              schoolIds: v.schoolIds,
              departmentIds: v.departmentIds,
              programIds: v.programIds,
            },
          })
        }
      />
    </div>
  );
}
