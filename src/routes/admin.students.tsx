import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { PageHeader } from "@/components/admin/common";
import { StudentExplorer } from "@/components/admin/StudentExplorer";

export const Route = createFileRoute("/admin/students")({
  head: () => ({ meta: [{ title: "Student Details — Admin" }] }),
  component: StudentDetailsPage,
});

function StudentDetailsPage() {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <PageHeader title="Student Details" subtitle="Performance across your assigned subjects" />
      <StudentExplorer
        mode="page"
        selectedIds={selectedIds}
        onSelectedIdsChange={setSelectedIds}
      />
    </div>
  );
}
