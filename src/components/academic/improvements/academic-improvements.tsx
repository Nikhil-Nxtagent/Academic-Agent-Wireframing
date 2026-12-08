import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { FileSearch } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  activeFilterCount,
  applyFilters,
  BANDS,
  defaultSearch,
  fromList,
  kindOptions,
  RANGES,
  STATES,
  SORTS,
  toList,
  type ReportSearch,
} from "./filters";
import { FilterBar } from "./filter-bar";
import { KpiStrip } from "./kpi-strip";
import { ReportCard } from "./report-card";
import { ReportRow } from "./report-row";
import { buildReports, collectDetails, type Mode } from "./report-model";
import { ensureDemoAttempts } from "@/components/academic/practice/demo-attempts";
import { ensureAssessmentDemoAttempts } from "@/components/academic/assessment/demo-attempts";
import { getAcademicOverrides } from "@/data/academic-bridge";

export function AcademicImprovements({
  mode,
  search: searchProp,
  route,
}: {
  mode: Mode;
  search: Partial<ReportSearch>;
  route: "/academic/improvements/assessments" | "/academic/improvements/practice";
}) {
  const search = { ...defaultSearch, ...searchProp };
  const navigate = useNavigate();
  // Stored attempts live in localStorage, so only read them after hydration.
  const [hydrated, setHydrated] = useState(false);
  const details = useMemo(() => collectDetails(), []);

  // Seed demo attempts so every report card opens the full results page.
  useEffect(() => {
    const overrides = getAcademicOverrides();
    for (const d of details) {
      const ov = overrides?.bySubject[d.subject.id] ?? null;
      ensureDemoAttempts(d, ov);
      ensureAssessmentDemoAttempts(d, ov);
    }
    setHydrated(true);
  }, [details]);
  const all = useMemo(() => buildReports(mode, hydrated), [mode, hydrated]);
  const visible = useMemo(() => applyFilters(all, search), [all, search]);

  const update = (patch: Partial<ReportSearch>) =>
    navigate({
      to: route,
      replace: true,
      search: (prev) => ({ ...prev, ...patch }) as ReportSearch,
    });
  const reset = () => navigate({
      to: route,
      replace: true,
      search: { ...defaultSearch, view: search.view },
    });

  const subjectOptions = useMemo(
    () =>
      details.map((d) => ({ value: d.subject.id, label: `${d.subject.code} — ${d.subject.name}` })),
    [details],
  );

  const selectedSubjects = toList(search.subjects);
  const chapterOptions = useMemo(() => {
    const pool = all.filter(
      (r) => selectedSubjects.length === 0 || selectedSubjects.includes(r.subjectId),
    );
    return [...new Set(pool.map((r) => r.chapterName))]
      .sort((a, b) => a.localeCompare(b))
      .map((c) => ({ value: c, label: c }));
  }, [all, search.subjects]);

  const chips: { key: string; label: string; clear: () => void }[] = [];
  if (search.q.trim())
    chips.push({ key: "q", label: `“${search.q.trim()}”`, clear: () => update({ q: "" }) });
  for (const id of selectedSubjects) {
    const label = subjectOptions.find((o) => o.value === id)?.label ?? id;
    chips.push({
      key: `s-${id}`,
      label,
      clear: () => update({ subjects: fromList(selectedSubjects.filter((v) => v !== id)) }),
    });
  }
  for (const c of toList(search.chapters)) {
    chips.push({
      key: `c-${c}`,
      label: c,
      clear: () =>
        update({ chapters: fromList(toList(search.chapters).filter((v) => v !== c)) }),
    });
  }
  if (search.band !== "all")
    chips.push({
      key: "band",
      label: BANDS.find((b) => b.value === search.band)?.label ?? search.band,
      clear: () => update({ band: "all" }),
    });
  if (search.range !== "all")
    chips.push({
      key: "range",
      label: RANGES.find((b) => b.value === search.range)?.label ?? search.range,
      clear: () => update({ range: "all" }),
    });
  if (search.kind !== "all")
    chips.push({
      key: "kind",
      label: kindOptions(mode).find((b) => b.value === search.kind)?.label ?? search.kind,
      clear: () => update({ kind: "all" }),
    });
  if (search.state !== "all")
    chips.push({
      key: "state",
      label: STATES.find((b) => b.value === search.state)?.label ?? search.state,
      clear: () => update({ state: "all" }),
    });

  const filtered = activeFilterCount(search) > 0;
  const sortLabel = SORTS.find((s) => s.value === search.sort)?.label ?? "Most recent";

  return (
    <div className="space-y-5">
      <KpiStrip
        mode={mode}
        visible={visible}
        total={all.length}
        filtered={filtered}
        details={details}
        totalTopics={details.reduce((a, d) => a + d.totalTopics, 0)}
        totalSubjects={details.length}
        activeBand={search.band}
        onPickBand={(band) => update({ band })}
        onPickSubject={(subjectId) => update({ subjects: subjectId, chapters: "" })}
      />

      <FilterBar
        mode={mode}
        search={search}
        update={update}
        reset={reset}
        subjectOptions={subjectOptions}
        chapterOptions={chapterOptions}
        resultCount={visible.length}
        chips={chips}
      />

      <section>
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-base font-semibold text-foreground">
            {mode === "assessments" ? "Assessment reports" : "Practice reports"}
          </h2>
          <span className="text-xs text-muted-foreground">{sortLabel}</span>
        </div>

        {visible.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-card p-12 text-center">
            <FileSearch className="mx-auto h-8 w-8 text-muted-foreground" />
            <p className="mt-3 text-sm font-medium text-foreground">
              {filtered
                ? "No reports match these filters"
                : `No ${mode === "assessments" ? "assessment" : "practice"} reports yet`}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {filtered
                ? "Try widening the date range or clearing a filter."
                : "Complete one from your dashboard to see it here."}
            </p>
            {filtered && (
              <Button variant="outline" size="sm" className="mt-4" onClick={reset}>
                Clear all filters
              </Button>
            )}
          </div>
        ) : search.view === "list" ? (
          <div className="overflow-hidden rounded-xl border border-border bg-card">
            {visible.map((r) => (
              <ReportRow key={`${r.id}-${r.attemptNo}-${r.timestamp}`} r={r} />
            ))}
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((r) => (
              <ReportCard key={`${r.id}-${r.attemptNo}-${r.timestamp}`} r={r} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
