import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Pencil, ChevronRight } from "lucide-react";
import { DeleteRecordButton } from "@/components/ops/DeleteRecordButton";
import { PageHeader, SectionCard } from "@/components/admin/common";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { RecentActivityButton } from "@/components/ops/ActivityDialog";
import {
  useStore, BATCH_KINDS, batchKindLabel, activeSemesterId, batchTermId, batchTermIds, batchIsInTerm, orderedTerms, termLabel,
  currentTermIdFor, termsSetUpFor,
  type Batch, type BatchKind,
} from "@/data/mockStore";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const ALL_TERMS = "__all";
import { useParentPickers } from "@/components/ops/parentFields";
import type { FormValues } from "@/components/ops/ops-ui";
import { EntityDialog, NewButton, EmptyRow, Pagination, usePagination } from "@/components/ops/ops-ui";
import { normalizeKey, nearMatch } from "@/lib/entityMatch";
import { toast } from "sonner";
import { BulkImportActions } from "@/components/ops/import/BulkImportButton";

export const Route = createFileRoute("/ops/batches/")({
  head: () => ({
    meta: [
      { title: "Batches — Operations Admin" },
      { name: "description", content: "Create student batches, connect optional programs, academic terms, and subjects." },
      { property: "og:title", content: "Batches — Operations Admin" },
      { property: "og:description", content: "Manage student batches and subject enrollment." },
    ],
  }),
  component: BatchesPage,
});

function BatchesPage() {
  const { data, saveBatch } = useStore();
  const [editing, setEditing] = useState<Batch | null>(null);
  const activeTerm = activeSemesterId(data);
  const [termFilter, setTermFilter] = useState<string>(activeTerm);

  const { parentData, parentFields, parentBlank, parentInitialFor } = useParentPickers();
  const terms = orderedTerms(data);
  const optionsForCampus = (campusId?: string) => {
    const list = campusId ? termsSetUpFor(data, campusId) : terms;
    const activeId = campusId ? currentTermIdFor(data, campusId) : activeTerm;
    return list.map((t) => ({
      value: t.id,
      label: `${t.label}${t.id === activeId ? " · Current" : ""}`,
    }));
  };
  const termOptions = optionsForCampus();
  const fields = [
    { key: "name", label: "Batch name", type: "text" as const, placeholder: "CSE-A — 2025 intake" },
    { key: "year", label: "Intake year", type: "number" as const, placeholder: "2025" },
    ...parentFields,
    {
      key: "semesterIds", label: "Academic terms", type: "multiselect" as const, options: termOptions,
      // A batch runs on its campus's calendar, so only that campus's terms show.
      optionsFor: (v: FormValues) => optionsForCampus(v.campusId as string | undefined),
    },
    {
      key: "programId", label: "Program (optional)", type: "select" as const,
      options: parentData.programs.map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` })),
      optionsFor: (v: FormValues) => parentData.programs
        .filter((p) => !v.departmentId || p.departmentId === v.departmentId)
        .map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` })),
    },
    {
      key: "kind", label: "Batch type", type: "select" as const,
      options: BATCH_KINDS.map((k) => ({ value: k.value, label: k.label })),
    },
  ];

  const visible =
    termFilter === ALL_TERMS
      ? data.batches
      : data.batches.filter((b) => batchIsInTerm(data, b, termFilter));
  const pg = usePagination(visible, 25);

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <PageHeader
        title="Batches"
        subtitle="Group students by intake year, program and academic terms"
        action={
          <div className="flex flex-wrap gap-2">
            <RecentActivityButton module="batches" />
            <BulkImportActions kind="batches" to="/ops/batches/import" />
                    <EntityDialog
            title="New batch"
            fields={fields}
            trigger={<NewButton label="New batch" />}
            initial={parentBlank}
            onSubmit={(v) => {
              if (!v.name || !v.departmentId) return;
              // Default to whatever term is running at this batch's campus.
              const term =
                v.semesterIds?.split(";").filter(Boolean) ?? [];
              if (term.length === 0) term.push((v.campusId ? currentTermIdFor(data, v.campusId) : "") || activeTerm);
              // The same batch name may repeat in a different term — only clash inside one term.
              const sameTerm = data.batches.filter((b) => term.some((id) => batchIsInTerm(data, b, id)));
              const exact = sameTerm.find((b) => normalizeKey(b.name) === normalizeKey(v.name));
              if (exact) {
                toast.error(`"${exact.name}" already exists in this term`, {
                  description: "Same name, just written differently. Edit the existing batch instead.",
                });
                return;
              }
              const near = nearMatch(v.name, sameTerm);
              if (near && !window.confirm(`This looks a lot like the existing batch "${near.name}". Create "${v.name}" as a separate batch anyway?`)) {
                return;
              }
              saveBatch({
                name: v.name.trim(),
                year: Number(v.year) || new Date().getFullYear(),
                departmentId: v.departmentId,
                semesterIds: term,
                programId: v.programId || undefined,
                kind: (v.kind as BatchKind) || "core",
              });
            }}
          />

          </div>
        }
      />

      <SectionCard
        title={`Batches (${visible.length})`}
        action={
          <Select value={termFilter} onValueChange={setTermFilter}>
            <SelectTrigger className="w-[230px]">
              <SelectValue placeholder="Term" />
            </SelectTrigger>
            <SelectContent>
              {terms.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.label}{t.isCurrent ? " · Current" : ""}
                </SelectItem>
              ))}
              <SelectItem value={ALL_TERMS}>All terms (incl. past)</SelectItem>
            </SelectContent>
          </Select>
        }
      >
        <ul className="divide-y">
          {pg.pageItems.map((b) => (
            <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <Link to="/ops/batches/$batchId" params={{ batchId: b.id }} className="font-medium hover:text-accent-purple">
                  {b.name}
                </Link>
                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                  <Badge variant="secondary">{data.departments.find((d) => d.id === b.departmentId)?.name ?? "—"}</Badge>
                  <Badge variant="outline">{batchKindLabel(b.kind)}</Badge>
                   <Badge variant={batchIsInTerm(data, b, activeTerm) ? "default" : "outline"}>
                     {batchTermIds(data, b).map((id) => termLabel(data, id)).join(", ")}
                     {batchIsInTerm(data, b, activeTerm) ? "" : " · past"}
                  </Badge>
                  <span>Year {b.year}</span>
                  <span>·</span>
                  <span>{b.studentIds.length} students</span>
                  <span>·</span>
                  <span>{b.subjectIds.length} subjects</span>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="icon" aria-label="Edit" onClick={() => setEditing(b)}>
                  <Pencil className="h-4 w-4" />
                </Button>
                <DeleteRecordButton kind="batch" id={b.id} />
                <Link to="/ops/batches/$batchId" params={{ batchId: b.id }}>
                  <Button variant="ghost" size="icon" aria-label="Open">
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </Link>
              </div>
            </li>
          ))}
        </ul>
        {visible.length === 0 && (
          <EmptyRow
            text={
              termFilter === ALL_TERMS
                ? "No batches yet."
                : `No batches in ${termLabel(data, termFilter)} yet. Switch the term filter to see other terms.`
            }
          />
        )}
        <Pagination {...pg} onPageChange={pg.setPage} label="batches" />
      </SectionCard>

      <EntityDialog
        key={editing?.id ?? "none"}
        title="Edit batch"
        fields={fields}
        initial={{
          ...parentInitialFor(editing?.departmentId),
          name: editing?.name ?? "",
          year: String(editing?.year ?? ""),
          semesterIds: editing ? batchTermIds(data, editing).join(";") : activeTerm,
          programId: editing?.programId ?? "",
          kind: editing?.kind ?? "core",
        }}
        open={!!editing}
        onOpenChange={(o) => !o && setEditing(null)}
        onSubmit={(v) =>
          editing &&
          saveBatch({
            id: editing.id,
            name: v.name,
            year: Number(v.year) || editing.year,
            departmentId: v.departmentId,
            semesterIds: v.semesterIds?.split(";").filter(Boolean) ?? batchTermIds(data, editing),
            programId: v.programId || undefined,
            kind: (v.kind as BatchKind) || editing.kind,
          })
        }
      />
    </div>
  );
}
