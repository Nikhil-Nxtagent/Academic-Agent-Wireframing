import { createFileRoute } from "@tanstack/react-router";
import { PageHeader, SectionCard } from "@/components/admin/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import { useStore, type AdminUser } from "@/data/mockStore";

export const Route = createFileRoute("/admin/users/assignments")({
  head: () => ({ meta: [{ title: "Assignments" }] }),
  component: AssignmentsPage,
});

function AssignmentsPage() {
  const { data, currentUser, updateAssignments } = useStore();
  const [editing, setEditing] = useState<AdminUser | null>(null);
  const [pickedSubs, setPickedSubs] = useState<string[]>([]);

  if (currentUser.role === "faculty") {
    return (
      <div className="mx-auto max-w-7xl px-6 py-8">
        <PageHeader title="Assignments" />
        <SectionCard title="Restricted">
          <p className="text-sm text-muted-foreground">Only HoDs and the Dean can manage assignments.</p>
        </SectionCard>
      </div>
    );
  }

  const scopeDeps = new Set(
    currentUser.role === "hod"
      ? currentUser.assignments.departmentIds ?? []
      : currentUser.assignments.departmentIds ?? [],
  );
  const faculty = data.users.filter(
    (u) => u.role === "faculty" && (u.assignments.departmentIds ?? []).some((d) => scopeDeps.has(d)),
  );
  const subjectsInScope = data.subjects.filter((s) => scopeDeps.has(s.departmentId));

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <PageHeader title="Assignments" subtitle="Map faculty to subjects" />
      <SectionCard title="Faculty assignments">
        <ul className="divide-y">
          {faculty.map((f) => (
            <li key={f.id} className="flex items-center justify-between py-3">
              <div>
                <div className="font-medium">{f.name}</div>
                <div className="mt-1 flex flex-wrap gap-1">
                  {(f.assignments.subjectIds ?? []).map((id) => (
                    <Badge key={id} variant="secondary">
                      {data.subjects.find((s) => s.id === id)?.name}
                    </Badge>
                  ))}
                  {(f.assignments.subjectIds ?? []).length === 0 && (
                    <span className="text-xs text-muted-foreground">No subjects assigned</span>
                  )}
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setEditing(f);
                  setPickedSubs(f.assignments.subjectIds ?? []);
                }}
              >
                Edit
              </Button>
            </li>
          ))}
        </ul>
      </SectionCard>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign subjects to {editing?.name}</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {subjectsInScope.map((s) => {
              const checked = pickedSubs.includes(s.id);
              return (
                <Label key={s.id} className="flex items-center gap-2 rounded-lg border p-2 text-sm">
                  <Checkbox
                    checked={checked}
                    onCheckedChange={(v) =>
                      setPickedSubs((prev) =>
                        v ? [...prev, s.id] : prev.filter((id) => id !== s.id),
                      )
                    }
                  />
                  <span>
                    <span className="font-mono text-xs">{s.code}</span> — {s.name}
                  </span>
                </Label>
              );
            })}
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
            <Button
              onClick={() => {
                if (editing) updateAssignments(editing.id, { subjectIds: pickedSubs });
                setEditing(null);
              }}
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
