import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { PageHeader, SectionCard } from "@/components/admin/common";
import { Input } from "@/components/ui/input";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { useStore, visibleStudents } from "@/data/mockStore";

export const Route = createFileRoute("/admin/users/students")({
  head: () => ({ meta: [{ title: "Students" }] }),
  component: StudentsPage,
});

function StudentsPage() {
  const { data, currentUser } = useStore();
  const students = visibleStudents(currentUser, data);
  const [q, setQ] = useState("");
  const rows = students.filter((s) => s.name.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <PageHeader title="Students" subtitle={`${students.length} in your scope`} />
      <SectionCard title="All students" action={<Input placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} className="w-[220px]" />}>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Section</TableHead>
                <TableHead className="text-right">Subjects</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.slice(0, 100).map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="font-medium">{s.name}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{s.email}</TableCell>
                  <TableCell>{data.departments.find((d) => d.id === s.departmentId)?.name}</TableCell>
                  <TableCell>{data.sections.find((sec) => sec.id === s.sectionId)?.name}</TableCell>
                  <TableCell className="text-right">{s.enrolledSubjectIds.length}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </SectionCard>
    </div>
  );
}
