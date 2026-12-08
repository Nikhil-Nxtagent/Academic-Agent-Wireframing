import { createFileRoute } from "@tanstack/react-router";
import { PageHeader, SectionCard } from "@/components/admin/common";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useStore } from "@/data/mockStore";

export const Route = createFileRoute("/admin/users/hods")({
  head: () => ({ meta: [{ title: "HoDs" }] }),
  component: HodsPage,
});

function HodsPage() {
  const { data, currentUser } = useStore();
  if (currentUser.role !== "dean") {
    return (
      <div className="mx-auto max-w-7xl px-6 py-8">
        <PageHeader title="Heads of Department" />
        <SectionCard title="Restricted">
          <p className="text-sm text-muted-foreground">Only the Dean can manage HoDs.</p>
        </SectionCard>
      </div>
    );
  }
  const scopeDeps = new Set(currentUser.assignments.departmentIds ?? []);
  const hods = data.users.filter(
    (u) => u.role === "hod" && (u.assignments.departmentIds ?? []).some((d) => scopeDeps.has(d)),
  );

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <PageHeader title="Heads of Department" subtitle={`${hods.length} HoDs`} />
      <SectionCard title="Roster">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Departments</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {hods.map((h) => (
              <TableRow key={h.id}>
                <TableCell className="font-medium">{h.name}</TableCell>
                <TableCell className="text-xs text-muted-foreground">{h.email}</TableCell>
                <TableCell className="space-x-1">
                  {(h.assignments.departmentIds ?? []).map((id) => (
                    <Badge key={id} variant="secondary">
                      {data.departments.find((d) => d.id === id)?.name}
                    </Badge>
                  ))}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </SectionCard>
    </div>
  );
}
