import { useEffect, useState } from "react";
import {
  ArrowUpDown,
  Check,
  ChevronDown,
  LayoutGrid,
  List,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type { Mode } from "./report-model";
import {
  BANDS,
  RANGES,
  SORTS,
  STATES,
  fromList,
  kindOptions,
  toList,
  type ReportSearch,
} from "./filters";

type Option = { value: string; label: string };

function MultiSelect({
  label,
  options,
  selected,
  onChange,
}: {
  label: string;
  options: Option[];
  selected: string[];
  onChange: (next: string[]) => void;
}) {
  const summary =
    selected.length === 1
      ? (options.find((o) => o.value === selected[0])?.label ?? label)
      : label;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className={cn(
            "h-9 w-[9.5rem] justify-between gap-1.5 bg-background text-xs font-medium",
            selected.length > 0 && "border-primary/50 text-primary",
          )}
        >
          <span className="truncate">{summary}</span>
          {selected.length > 1 ? (
            <span className="shrink-0 rounded-full bg-primary px-1.5 text-[10px] font-semibold text-primary-foreground">
              {selected.length}
            </span>
          ) : (
            <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-50" />
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="max-h-72 w-64 overflow-auto p-1">
        {options.length === 0 ? (
          <p className="p-3 text-xs text-muted-foreground">Nothing to choose yet.</p>
        ) : (
          options.map((o) => {
            const on = selected.includes(o.value);
            return (
              <button
                key={o.value}
                type="button"
                onClick={() =>
                  onChange(
                    on ? selected.filter((v) => v !== o.value) : [...selected, o.value],
                  )
                }
                className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs hover:bg-muted"
              >
                <span
                  className={cn(
                    "flex h-4 w-4 items-center justify-center rounded border",
                    on ? "border-primary bg-primary text-primary-foreground" : "border-border",
                  )}
                >
                  {on && <Check className="h-3 w-3" />}
                </span>
                <span className="truncate">{o.label}</span>
              </button>
            );
          })
        )}
        {selected.length > 0 && (
          <button
            type="button"
            onClick={() => onChange([])}
            className="mt-1 w-full rounded-md px-2 py-1.5 text-left text-xs text-muted-foreground hover:bg-muted"
          >
            Clear
          </button>
        )}
      </PopoverContent>
    </Popover>
  );
}

function Dropdown({
  value,
  options,
  onChange,
  width = "w-[9.5rem]",
}: {
  value: string;
  options: readonly Option[];
  onChange: (v: string) => void;
  width?: string;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger
        className={cn(
          "h-9 bg-background text-xs",
          width,
          value !== "all" && value !== "recent" && "border-primary/50 text-primary",
        )}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value} className="text-xs">
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function FilterBar({
  mode,
  search,
  update,
  reset,
  subjectOptions,
  chapterOptions,
  resultCount,
  chips,
}: {
  mode: Mode;
  search: ReportSearch;
  update: (patch: Partial<ReportSearch>) => void;
  reset: () => void;
  subjectOptions: Option[];
  chapterOptions: Option[];
  resultCount: number;
  chips: { key: string; label: string; clear: () => void }[];
}) {
  // Local text state keeps typing smooth; the URL is updated on a debounce.
  const [q, setQ] = useState(search.q);
  useEffect(() => setQ(search.q), [search.q]);
  useEffect(() => {
    if (q === search.q) return;
    const t = setTimeout(() => update({ q }), 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      {/* Row 1 — search, sort, view */}
      <div className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={
              mode === "assessments"
                ? "Search assessments, subjects, chapters…"
                : "Search practice sets, subjects, topics…"
            }
            className="h-9 pl-9 pr-8 text-sm"
          />
          {q && (
            <button
              type="button"
              onClick={() => setQ("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5">
            <ArrowUpDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            <Dropdown
              value={search.sort}
              options={SORTS}
              onChange={(v) => update({ sort: v })}
              width="w-[12rem]"
            />
          </div>

          <div className="inline-flex h-9 items-center gap-1 rounded-md border border-border px-1">
            <button
              type="button"
              aria-label="Grid view"
              aria-pressed={search.view === "grid"}
              onClick={() => update({ view: "grid" })}
              className={cn(
                "rounded p-1.5",
                search.view === "grid"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="List view"
              aria-pressed={search.view === "list"}
              onClick={() => update({ view: "list" })}
              className={cn(
                "rounded p-1.5",
                search.view === "list"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Row 2 — filters */}
      <div className="flex flex-wrap items-center gap-2 border-t border-border bg-muted/30 px-3 py-2.5">
        <span className="inline-flex items-center gap-1.5 pr-1 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Filters
        </span>
        <MultiSelect
          label="Subject"
          options={subjectOptions}
          selected={toList(search.subjects)}
          onChange={(next) => update({ subjects: fromList(next), chapters: "" })}
        />
        <MultiSelect
          label="Chapter"
          options={chapterOptions}
          selected={toList(search.chapters)}
          onChange={(next) => update({ chapters: fromList(next) })}
        />
        <Dropdown
          value={search.band}
          options={BANDS}
          onChange={(v) => update({ band: v })}
          width="w-[10.5rem]"
        />
        <Dropdown
          value={search.range}
          options={RANGES}
          onChange={(v) => update({ range: v })}
        />
        <Dropdown
          value={search.kind}
          options={kindOptions(mode)}
          onChange={(v) => update({ kind: v })}
        />
        <Dropdown
          value={search.state}
          options={STATES}
          onChange={(v) => update({ state: v })}
        />
        {chips.length > 0 && (
          <button
            type="button"
            onClick={reset}
            className="ml-auto text-[11px] font-medium text-primary hover:underline"
          >
            Clear all
          </button>
        )}
      </div>

      {/* Row 3 — result count + active chips */}
      <div className="flex flex-wrap items-center gap-2 border-t border-border px-3 py-2">
        <span className="text-xs font-medium text-foreground">
          {resultCount} report{resultCount === 1 ? "" : "s"}
        </span>
        {chips.length === 0 ? (
          <span className="text-[11px] text-muted-foreground">No filters applied</span>
        ) : (
          chips.map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={c.clear}
              className="inline-flex max-w-[16rem] items-center gap-1 rounded-full border border-border bg-muted px-2 py-0.5 text-[11px] text-foreground transition-colors hover:border-primary/40 hover:text-primary"
            >
              <span className="truncate">{c.label}</span>
              <X className="h-3 w-3 shrink-0" />
            </button>
          ))
        )}
      </div>
    </div>
  );
}
