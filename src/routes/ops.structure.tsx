import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Search, ChevronsDownUp, ChevronsUpDown } from "lucide-react";
import { PageHeader } from "@/components/admin/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useStore } from "@/data/mockStore";
import {
  StructureTree, useOpsStructure, type StructureMode,
} from "@/components/ops/StructureTree";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/ops/structure")({
  head: () => ({
    meta: [
      { title: "Structure map — Operations Admin" },
      {
        name: "description",
        content:
          "Live tree view of institutes, departments, HoDs, faculty, subjects, batches and students for this partner.",
      },
      { property: "og:title", content: "Structure map — Operations Admin" },
      {
        property: "og:description",
        content: "Visual org tree of the institution's academic structure.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: StructurePage,
});

function StructurePage() {
  const { data } = useStore();
  const [mode, setMode] = useState<StructureMode>("department");
  const [query, setQuery] = useState("");
  const [expand, setExpand] = useState<{ value: boolean | null; seq: number }>({
    value: null,
    seq: 0,
  });
  const root = useOpsStructure(mode);

  const faculty = data.users.filter((u) => u.role === "faculty");
  const legend = [
    { label: "Institutes", value: data.schools.length },
    { label: "Departments", value: data.departments.length },
    { label: "Faculty", value: faculty.length },
    { label: "Subjects", value: data.subjects.length },
    { label: "Batches", value: data.batches.length },
    { label: "Students", value: data.students.length },
  ];

  return (
    <div className="mx-auto max-w-6xl px-6 py-8">
      <PageHeader
        title="Structure map"
        subtitle="Live view of how institutes, departments, faculty, subjects and batches connect. Updates instantly as you make changes elsewhere."
      />

      <div className="mb-4 flex flex-wrap gap-2">
        {legend.map((l) => (
          <Badge key={l.label} variant="secondary" className="gap-1 px-2.5 py-1">
            <span className="font-semibold">{l.value}</span>
            <span className="text-muted-foreground">{l.label}</span>
          </Badge>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="inline-flex items-center gap-1 rounded-lg bg-muted p-1">
          {(["department", "batch"] as StructureMode[]).map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm font-medium capitalize transition-all",
                mode === m
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              By {m}
            </button>
          ))}
        </div>

        <div className="relative min-w-[200px] flex-1">
          <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search department, faculty, subject, batch…"
            className="pl-8"
          />
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => setExpand((p) => ({ value: true, seq: p.seq + 1 }))}
        >
          <ChevronsUpDown className="h-3.5 w-3.5" />
          Expand all
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setExpand((p) => ({ value: false, seq: p.seq + 1 }))}
        >
          <ChevronsDownUp className="h-3.5 w-3.5" />
          Collapse all
        </Button>
      </div>

      <StructureTree
        key={`${mode}-${expand.seq}`}
        root={root}
        query={query}
        expandAll={expand.value}
      />

      <p className="mt-4 text-xs text-muted-foreground">
        Red markers flag gaps that break the student experience: departments without an HoD,
        subjects without faculty, batches without students.
      </p>
    </div>
  );
}
