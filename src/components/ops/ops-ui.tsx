import type React from "react";
import { useEffect, useState, type ReactNode } from "react";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { ChevronLeft, ChevronRight, ChevronsUpDown, Plus, X } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";

/** Option for the shared multi-select. */
export type MultiOption = { value: string; label: string };

/** How a teaching team reads in one line: names for 1–2, a count beyond that. */
export function teamLabel(ids: string[], users: { id: string; name: string }[]): string {
  if (ids.length === 0) return "Unassigned";
  const names = ids.map((id) => users.find((u) => u.id === id)?.name ?? id);
  if (names.length <= 2) return names.join(", ");
  return `${names.length} teachers`;
}

/**
 * Team picker used wherever more than one staff member can be attached
 * (teaching teams, per-batch teachers). Selected entries show as removable
 * chips; the popover lists every option with a checkbox.
 */
export function MultiSelect({
  options,
  value,
  onChange,
  placeholder = "Select…",
  emptyLabel = "None selected",
  ariaLabel,
}: {
  options: MultiOption[];
  value: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  emptyLabel?: string;
  ariaLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const toggle = (id: string, checked: boolean) =>
    onChange(checked ? [...value, id] : value.filter((x) => x !== id));
  const labelFor = (id: string) => options.find((o) => o.value === id)?.label ?? id;

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {value.length === 0 ? (
        <span className="text-xs text-muted-foreground">{emptyLabel}</span>
      ) : (
        value.map((id) => (
          <Badge key={id} variant="secondary" className="gap-1 pr-1">
            {labelFor(id)}
            <button
              type="button"
              className="rounded-full p-0.5 hover:bg-muted"
              aria-label={`Remove ${labelFor(id)}`}
              onClick={() => onChange(value.filter((x) => x !== id))}
            >
              <X className="h-3 w-3" />
            </button>
          </Badge>
        ))
      )}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 gap-1.5 px-2 text-xs"
            aria-label={ariaLabel ?? placeholder}
          >
            <ChevronsUpDown className="h-3.5 w-3.5" />
            {value.length === 0 ? placeholder : "Edit"}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-64 p-2" align="start">
          <div className="max-h-56 space-y-1 overflow-y-auto">
            {options.length === 0 && (
              <div className="px-2 py-3 text-xs text-muted-foreground">No options available.</div>
            )}
            {options.map((o) => {
              const checked = value.includes(o.value);
              return (
                <label
                  key={o.value}
                  className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted/60"
                >
                  <Checkbox
                    checked={checked}
                    onCheckedChange={(c) => toggle(o.value, !!c)}
                    aria-label={o.label}
                  />
                  <span className="truncate">{o.label}</span>
                </label>
              );
            })}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}

export type FieldDef =
  | {
      key: string;
      label: string;
      type: "text" | "email" | "number" | "textarea";
      placeholder?: string;
      /** Show this field only when the current values satisfy the test. */
      showIf?: (values: FormValues) => boolean;
    }
  | {
      key: string;
      label: string;
      type: "file";
      /** Passed straight to the file input, e.g. "application/pdf,video/*". */
      accept?: string;
      placeholder?: string;
      showIf?: (values: FormValues) => boolean;
    }
  | {
      key: string;
      label: string;
      type: "multiselect";
      options: { value: string; label: string }[];
      optionsFor?: (values: FormValues) => { value: string; label: string }[];
      placeholder?: string;
      showIf?: (values: FormValues) => boolean;
    }
  | {
      key: string;
      label: string;
      type: "select";
      options: { value: string; label: string }[];
      /** Recomputes the options from the current form values (cascading pickers). */
      optionsFor?: (values: FormValues) => { value: string; label: string }[];
      /** Fields to reset when this one changes — children of a cascade. */
      clears?: string[];
      placeholder?: string;
      showIf?: (values: FormValues) => boolean;
    };

export type FormValues = Record<string, string>;

/** Upload control: picks a file, keeps its name visible and hands back a data URL. */
function FileField({
  accept,
  hint,
  fileName,
  onPick,
  onClear,
}: {
  accept?: string;
  hint?: string;
  fileName: string;
  onPick: (name: string, dataUrl: string) => void;
  onClear: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [tooBig, setTooBig] = useState(false);

  return (
    <div className="grid gap-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <Input
          type="file"
          accept={accept}
          className="h-9 cursor-pointer text-xs file:mr-2 file:text-xs"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            setTooBig(false);
            if (file.size > 8 * 1024 * 1024) {
              setTooBig(true);
              e.target.value = "";
              return;
            }
            setBusy(true);
            const reader = new FileReader();
            reader.onload = () => {
              onPick(file.name, String(reader.result ?? ""));
              setBusy(false);
            };
            reader.onerror = () => setBusy(false);
            reader.readAsDataURL(file);
          }}
        />
        {fileName && (
          <Badge variant="secondary" className="gap-1 pr-1">
            {fileName}
            <button
              type="button"
              className="rounded-full p-0.5 hover:bg-muted"
              aria-label={`Remove ${fileName}`}
              onClick={onClear}
            >
              <X className="h-3 w-3" />
            </button>
          </Badge>
        )}
      </div>
      {busy && <span className="text-[11px] text-muted-foreground">Reading file…</span>}
      {tooBig && <span className="text-[11px] text-destructive">That file is over 8 MB — please upload a smaller one or paste a link.</span>}
      {hint && !tooBig && <span className="text-[11px] text-muted-foreground">{hint}</span>}
    </div>
  );
}

export function EntityDialog({
  title,
  fields,
  initial,
  trigger,
  open,
  onOpenChange,
  onSubmit,
  submitLabel = "Save",
}: {
  title: string;
  fields: FieldDef[];
  initial?: FormValues;
  trigger?: ReactNode;
  open?: boolean;
  onOpenChange?: (o: boolean) => void;
  onSubmit: (values: FormValues) => void;
  submitLabel?: string;
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = open ?? internalOpen;
  const setOpen = onOpenChange ?? setInternalOpen;
  const [values, setValues] = useState<FormValues>(initial ?? {});

  useEffect(() => {
    if (isOpen) setValues(initial ?? {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  return (
    <Dialog open={isOpen} onOpenChange={setOpen}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent className="max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3">
          {fields.filter((f) => !f.showIf || f.showIf(values)).map((f) => (
            <div key={f.key} className="grid gap-1.5">
              <Label className="text-xs text-muted-foreground">{f.label}</Label>
              {f.type === "file" ? (
                <FileField
                  accept={f.accept}
                  hint={f.placeholder}
                  fileName={values[`${f.key}__name`] ?? ""}
                  onPick={(name, dataUrl) =>
                    setValues((p) => ({ ...p, [f.key]: dataUrl, [`${f.key}__name`]: name }))
                  }
                  onClear={() => setValues((p) => ({ ...p, [f.key]: "", [`${f.key}__name`]: "" }))}
                />
              ) : f.type === "multiselect" ? (
                <MultiSelect
                  options={f.optionsFor ? f.optionsFor(values) : f.options}
                  value={(values[f.key] ?? "").split(";").filter(Boolean)}
                  onChange={(next) => setValues((p) => ({ ...p, [f.key]: next.join(";") }))}
                  placeholder={f.placeholder ?? `Select ${f.label.toLowerCase()}`}
                  emptyLabel="None selected"
                  ariaLabel={f.label}
                />
              ) : f.type === "select" ? (
                <Select
                  value={values[f.key] ?? ""}
                  onValueChange={(v) =>
                    setValues((p) => {
                      const next = { ...p, [f.key]: v };
                      for (const k of f.clears ?? []) next[k] = "";
                      return next;
                    })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder={`Select ${f.label.toLowerCase()}`} />
                  </SelectTrigger>
                  <SelectContent>
                    {(f.optionsFor ? f.optionsFor(values) : f.options).map((o) => (
                      <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : f.type === "textarea" ? (
                <Textarea
                  rows={3}
                  value={values[f.key] ?? ""}
                  placeholder={f.placeholder}
                  onChange={(e) => setValues((p) => ({ ...p, [f.key]: e.target.value }))}
                />
              ) : (
                <Input
                  type={f.type}
                  value={values[f.key] ?? ""}
                  placeholder={"placeholder" in f ? f.placeholder : undefined}
                  onChange={(e) => setValues((p) => ({ ...p, [f.key]: e.target.value }))}
                />
              )}
            </div>
          ))}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          <Button
            onClick={() => {
              onSubmit(values);
              setOpen(false);
            }}
          >
            {submitLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function NewButton({
  label,
  ...props
}: { label: string } & React.ComponentProps<typeof Button>) {
  return (
    <Button className="gap-2" {...props}>
      <Plus className="h-4 w-4" />
      {label}
    </Button>
  );
}


export function EmptyRow({ text }: { text: string }) {
  return (
    <Card className="border-dashed">
      <CardContent className="py-8 text-center text-sm text-muted-foreground">{text}</CardContent>
    </Card>
  );
}

/**
 * Full empty state for a list page: what's missing, how to create the first
 * record, and the bulk route when one exists.
 */
export function EmptyState({
  title,
  hint,
  action,
  secondary,
}: {
  title: string;
  hint?: string;
  action?: ReactNode;
  secondary?: ReactNode;
}) {
  return (
    <Card className="border-dashed">
      <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent-purple-soft/50 text-accent-purple">
          <Plus className="h-5 w-5" />
        </div>
        <div>
          <div className="font-medium">{title}</div>
          {hint && <div className="mt-1 text-sm text-muted-foreground">{hint}</div>}
        </div>
        <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
          {action}
          {secondary}
        </div>
      </CardContent>
    </Card>
  );
}

/** One labelled group of dependencies inside the delete dialog. */
function DependencyGroup({
  title,
  tone,
  items,
}: {
  title: string;
  tone: "danger" | "warn" | "muted";
  items: string[];
}) {
  if (items.length === 0) return null;
  const toneClass =
    tone === "danger"
      ? "border-destructive/40 bg-destructive/5"
      : tone === "warn"
        ? "border-amber-400/40 bg-amber-400/5"
        : "border-border bg-muted/40";
  return (
    <div className={`rounded-lg border p-3 ${toneClass}`}>
      <div className="text-xs font-semibold uppercase tracking-wide text-foreground/80">{title}</div>
      <ul className="mt-1.5 list-inside list-disc space-y-0.5 text-sm text-muted-foreground">
        {items.map((d) => <li key={d}>{d}</li>)}
      </ul>
    </div>
  );
}

/**
 * Two-step destructive confirmation.
 *
 * Step 1 shows exactly what depends on the record (blockers, cascades and
 * links that get cleared). Step 2 asks the admin to type DELETE before the
 * button unlocks. Records with blockers cannot be deleted at all.
 */
export function ConfirmDelete({
  open,
  onOpenChange,
  entity,
  name,
  dependents = [],
  cascading = [],
  detaching = [],
  onConfirm,
  blocked,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  entity: string;
  name: string;
  /** Blockers, e.g. ["3 subjects", "120 students"]. */
  dependents?: string[];
  /** Records that are deleted along with this one. */
  cascading?: string[];
  /** References that are simply cleared. */
  detaching?: string[];
  onConfirm: () => void;
  /** When true the record cannot be deleted until dependents are moved. */
  blocked?: boolean;
}) {
  const [typed, setTyped] = useState("");
  useEffect(() => { if (open) setTyped(""); }, [open]);
  const armed = typed.trim().toUpperCase() === "DELETE";
  const nothing = dependents.length === 0 && cascading.length === 0 && detaching.length === 0;

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete {entity.toLowerCase()} “{name}”?</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-3">
              <span className="block">
                {blocked
                  ? `This ${entity.toLowerCase()} still has things attached, so it cannot be deleted yet.`
                  : nothing
                    ? "Nothing else depends on it. This cannot be undone."
                    : "Here is everything this affects. This cannot be undone."}
              </span>
              <DependencyGroup title="Blocked by" tone="danger" items={dependents} />
              <DependencyGroup title="Will also be deleted" tone="warn" items={cascading} />
              <DependencyGroup title="Will be unlinked" tone="muted" items={detaching} />
              {blocked && (
                <span className="block">
                  Move or remove those first, then delete this {entity.toLowerCase()}.
                </span>
              )}
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>

        {!blocked && (
          <div className="space-y-1.5">
            <Label htmlFor="confirm-delete-word" className="text-sm">
              Type <span className="font-semibold text-foreground">DELETE</span> to confirm
            </Label>
            <Input
              id="confirm-delete-word"
              value={typed}
              autoComplete="off"
              placeholder="DELETE"
              onChange={(e) => setTyped(e.target.value)}
            />
          </div>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          {!blocked && (
            <AlertDialogAction
              onClick={(e) => {
                if (!armed) { e.preventDefault(); return; }
                onConfirm();
              }}
              disabled={!armed}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** Small helper so every screen phrases dependency counts the same way. */
export function dependentLabel(count: number, singular: string, plural = `${singular}s`) {
  return `${count} ${count === 1 ? singular : plural}`;
}

/* ------------------------------------------------------------------ *
 * Pagination
 * ------------------------------------------------------------------ */

/**
 * Client-side pagination over an in-memory array. Automatically clamps the
 * page when filtering (or deleting the last row on a page) shrinks the list.
 */
export function usePagination<T>(items: T[], defaultPageSize = 25) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(defaultPageSize);

  const total = items.length;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(page, pageCount);

  useEffect(() => {
    if (page !== current) setPage(current);
  }, [page, current]);

  const start = (current - 1) * pageSize;
  const pageItems = items.slice(start, start + pageSize);

  return {
    page: current,
    setPage,
    pageSize,
    setPageSize: (n: number) => {
      setPageSize(n);
      setPage(1);
    },
    pageCount,
    total,
    from: total === 0 ? 0 : start + 1,
    to: Math.min(start + pageSize, total),
    pageItems,
  };
}

function pageWindow(page: number, pageCount: number): (number | "…")[] {
  if (pageCount <= 7) return Array.from({ length: pageCount }, (_, i) => i + 1);
  const out: (number | "…")[] = [1];
  const from = Math.max(2, page - 1);
  const to = Math.min(pageCount - 1, page + 1);
  if (from > 2) out.push("…");
  for (let i = from; i <= to; i++) out.push(i);
  if (to < pageCount - 1) out.push("…");
  out.push(pageCount);
  return out;
}

export function Pagination({
  page,
  pageCount,
  pageSize,
  total,
  from,
  to,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions,
  label = "items",
}: {
  page: number;
  pageCount: number;
  pageSize: number;
  total: number;
  from: number;
  to: number;
  onPageChange: (p: number) => void;
  onPageSizeChange?: (n: number) => void;
  pageSizeOptions?: number[];
  label?: string;
}) {
  if (total <= pageSize && !(pageSizeOptions && total > Math.min(...pageSizeOptions))) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3">
      <span className="text-xs text-muted-foreground">
        Showing {from.toLocaleString()}–{to.toLocaleString()} of {total.toLocaleString()} {label}
      </span>
      <div className="flex flex-wrap items-center gap-2">
        {pageSizeOptions && onPageSizeChange && (
          <Select value={String(pageSize)} onValueChange={(v) => onPageSizeChange(Number(v))}>
            <SelectTrigger className="h-8 w-[110px] text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {pageSizeOptions.map((n) => (
                <SelectItem key={n} value={String(n)}>{n} / page</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="sm"
            className="h-8 px-2"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            aria-label="Previous page"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          {pageWindow(page, pageCount).map((p, i) =>
            p === "…" ? (
              <span key={`gap-${i}`} className="px-1 text-xs text-muted-foreground">…</span>
            ) : (
              <Button
                key={p}
                variant={p === page ? "default" : "ghost"}
                size="sm"
                className="h-8 min-w-8 px-2 text-xs"
                onClick={() => onPageChange(p)}
                aria-current={p === page ? "page" : undefined}
              >
                {p}
              </Button>
            ),
          )}
          <Button
            variant="outline"
            size="sm"
            className="h-8 px-2"
            disabled={page >= pageCount}
            onClick={() => onPageChange(page + 1)}
            aria-label="Next page"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
