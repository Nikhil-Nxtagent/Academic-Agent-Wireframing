import { useMemo, useState } from "react";
import { History } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { useStore, type AuditEntry } from "@/data/mockStore";

export function formatWhen(iso: string) {
  const d = new Date(iso);
  return `${d.toISOString().slice(0, 10)} ${d.toISOString().slice(11, 16)} UTC`;
}

export const AUDIT_MODULES = {
  campuses: { label: "Campuses", entities: ["Campus"] },
  institutes: { label: "Institutes", entities: ["Institute"] },
  departments: { label: "Departments", entities: ["Department"] },
  programs: { label: "Programs", entities: ["Program", "Term"] },
  subjects: {
    label: "Subjects",
    entities: [
      "Subject", "Chapter", "Topic", "Material", "Lesson", "Question",
      "Practice set", "Flashcard", "Content access", "AI Tutor",
    ],
  },
  faculty: { label: "Faculty", entities: ["User", "Assignments", "Faculty", "HoD", "Dean"] },
  batches: { label: "Batches", entities: ["Batch", "Content access", "Assessment schedule"] },
  students: { label: "Students", entities: ["Student", "Student import", "Bulk setup"] },
} as const;

export type AuditModuleKey = keyof typeof AUDIT_MODULES;

export function entriesForModule(log: AuditEntry[], key: AuditModuleKey) {
  const set = new Set<string>(AUDIT_MODULES[key].entities as readonly string[]);
  return log.filter((a) => set.has(a.entity));
}

export const ACTION_LABEL: Record<AuditEntry["action"], string> = {
  create: "Created",
  update: "Updated",
  delete: "Deleted",
  assign: "Assigned",
};

export function ActivityList({ entries }: { entries: AuditEntry[] }) {
  if (entries.length === 0) {
    return <p className="py-6 text-sm text-muted-foreground">No recorded activity for this module yet.</p>;
  }
  return (
    <ul className="divide-y">
      {entries.map((a) => (
        <li key={a.id} className="flex flex-wrap items-start justify-between gap-3 py-3 text-sm">
          <div className="min-w-0">
            <div className="break-words">{a.detail}</div>
            <div className="mt-0.5 text-xs text-muted-foreground">
              {a.actor} · {formatWhen(a.at)}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <Badge variant="outline">{a.entity}</Badge>
            <Badge variant="secondary">{ACTION_LABEL[a.action]}</Badge>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function RecentActivityButton({
  module,
  label = "Recent activity",
}: {
  module: AuditModuleKey;
  label?: string;
}) {
  const { data } = useStore();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");

  const entries = useMemo(() => {
    const base = entriesForModule(data.auditLog, module);
    const query = q.trim().toLowerCase();
    const matched = query
      ? base.filter(
          (a) =>
            a.detail.toLowerCase().includes(query) ||
            a.entity.toLowerCase().includes(query) ||
            a.actor.toLowerCase().includes(query),
        )
      : base;
    return matched
      .slice()
      .sort((x, y) => (x.at < y.at ? 1 : -1))
      .slice(0, 50);
  }, [data.auditLog, module, q]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="gap-2">
          <History className="h-4 w-4" /> {label}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[80vh] overflow-hidden sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Recent activity — {AUDIT_MODULES[module].label}</DialogTitle>
        </DialogHeader>
        <Input placeholder="Search this activity" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="max-h-[50vh] overflow-y-auto pr-1">
          <ActivityList entries={entries} />
        </div>
        <div className="flex justify-end border-t pt-3">
          <Button asChild variant="ghost" size="sm" onClick={() => setOpen(false)}>
            <Link to="/ops/audit">View full audit log</Link>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
