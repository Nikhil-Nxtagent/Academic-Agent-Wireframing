import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ScrollText } from "lucide-react";
import { PageHeader, SectionCard } from "@/components/admin/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useStore, type AuditEntry } from "@/data/mockStore";
import { Pagination, usePagination } from "@/components/ops/ops-ui";
import {
  AUDIT_MODULES, ACTION_LABEL, formatWhen, type AuditModuleKey,
} from "@/components/ops/ActivityDialog";

export { formatWhen };

export const Route = createFileRoute("/ops/audit")({
  head: () => ({
    meta: [
      { title: "Audit Log — Operations Admin" },
      { name: "description", content: "Chronological log of every administrative action taken in the operations portal." },
      { property: "og:title", content: "Audit Log — Operations Admin" },
      { property: "og:description", content: "Chronological record of administrative actions." },
    ],
  }),
  component: OpsAuditPage,
});

const RANGES: Record<string, number | null> = {
  all: null,
  "24h": 24 * 3600_000,
  "7d": 7 * 24 * 3600_000,
  "30d": 30 * 24 * 3600_000,
};

function OpsAuditPage() {
  const { data } = useStore();
  const [q, setQ] = useState("");
  const [moduleKey, setModuleKey] = useState<"all" | AuditModuleKey>("all");
  const [action, setAction] = useState<"all" | AuditEntry["action"]>("all");
  const [range, setRange] = useState("all");
  const [sort, setSort] = useState<"newest" | "oldest">("newest");

  const entries = useMemo(() => {
    const query = q.trim().toLowerCase();
    const moduleSet =
      moduleKey === "all" ? null : new Set<string>(AUDIT_MODULES[moduleKey].entities as readonly string[]);
    const span = RANGES[range];
    const cutoff = span ? Date.now() - span : null;

    return data.auditLog
      .filter((a) => {
        if (moduleSet && !moduleSet.has(a.entity)) return false;
        if (action !== "all" && a.action !== action) return false;
        if (cutoff && new Date(a.at).getTime() < cutoff) return false;
        if (!query) return true;
        return (
          a.detail.toLowerCase().includes(query) ||
          a.entity.toLowerCase().includes(query) ||
          a.actor.toLowerCase().includes(query)
        );
      })
      .slice()
      .sort((x, y) => (sort === "newest" ? (x.at < y.at ? 1 : -1) : x.at > y.at ? 1 : -1));
  }, [data.auditLog, q, moduleKey, action, range, sort]);

  const pg = usePagination(entries, 50);
  const filtersOn = !!q || moduleKey !== "all" || action !== "all" || range !== "all" || sort !== "newest";

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <PageHeader title="Audit Log" subtitle="Chronological log of all administrative actions" />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Input
          className="max-w-xs"
          placeholder="Search description, person or record"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <Select value={moduleKey} onValueChange={(v) => setModuleKey(v as typeof moduleKey)}>
          <SelectTrigger className="w-[190px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All modules</SelectItem>
            {(Object.keys(AUDIT_MODULES) as AuditModuleKey[]).map((k) => (
              <SelectItem key={k} value={k}>{AUDIT_MODULES[k].label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={action} onValueChange={(v) => setAction(v as typeof action)}>
          <SelectTrigger className="w-[170px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All changes</SelectItem>
            {(Object.keys(ACTION_LABEL) as AuditEntry["action"][]).map((a) => (
              <SelectItem key={a} value={a}>{ACTION_LABEL[a]}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={range} onValueChange={setRange}>
          <SelectTrigger className="w-[170px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All time</SelectItem>
            <SelectItem value="24h">Last 24 hours</SelectItem>
            <SelectItem value="7d">Last 7 days</SelectItem>
            <SelectItem value="30d">Last 30 days</SelectItem>
          </SelectContent>
        </Select>
        <Select value={sort} onValueChange={(v) => setSort(v as typeof sort)}>
          <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="newest">Newest first</SelectItem>
            <SelectItem value="oldest">Oldest first</SelectItem>
          </SelectContent>
        </Select>
        {filtersOn && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => { setQ(""); setModuleKey("all"); setAction("all"); setRange("all"); setSort("newest"); }}
          >
            Clear filters
          </Button>
        )}
      </div>

      <SectionCard
        title={`Showing ${entries.length} of ${data.auditLog.length} entries`}
        icon={<ScrollText className="h-4 w-4" />}
        iconTone="green"
      >
        <ul className="divide-y">
          {pg.pageItems.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
              <div>
                <div>{a.detail}</div>
                <div className="mt-0.5 text-xs text-muted-foreground">
                  {a.actor} · {formatWhen(a.at)}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <Badge variant="outline">{a.entity}</Badge>
                <Badge variant="secondary">{ACTION_LABEL[a.action]}</Badge>
              </div>
            </li>
          ))}
          {entries.length === 0 && <li className="py-4 text-sm text-muted-foreground">No entries match your filters.</li>}
        </ul>
        <Pagination {...pg} onPageChange={pg.setPage} label="entries" />
      </SectionCard>
    </div>
  );
}
