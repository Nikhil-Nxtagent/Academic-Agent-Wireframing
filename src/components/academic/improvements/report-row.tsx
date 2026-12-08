import { ArrowRight, Repeat } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  DeltaChip,
  KindBadge,
  RetakeLink,
  ViewReportLink,
  scoreColor,
  scoreFill,
} from "./report-card";
import {
  formatDate,
  formatDuration,
  relativeDay,
  type ReportItem,
} from "./report-model";

export function ReportRow({ r }: { r: ReportItem }) {
  const duration = formatDuration(r.seconds);
  return (
    <div className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-3 last:border-0 hover:bg-muted/40">
      <div className={cn("h-8 w-1 rounded-full", scoreFill(r.score))} />
      <div className="min-w-[12rem] flex-1">
        <div className="flex items-center gap-2">
          <KindBadge kind={r.kind} />
          <span className="truncate text-sm font-medium text-foreground">{r.title}</span>
        </div>
        <div className="mt-0.5 truncate text-[11px] text-muted-foreground">
          {r.subjectCode} · {r.chapterName}
          {r.topicName ? ` · ${r.topicName}` : ""}
        </div>
      </div>
      <div className={cn("w-16 text-right text-lg font-bold tabular-nums", scoreColor(r.score))}>
        {r.score}%
      </div>
      <div className="w-32">
        <DeltaChip delta={r.delta} />
      </div>
      <div className="w-36 text-[11px] text-muted-foreground">
        {formatDate(r.timestamp)}
        <div>{relativeDay(r.timestamp)}</div>
      </div>
      <div className="w-20 text-[11px] text-muted-foreground">{duration ?? "—"}</div>
      <div className="flex items-center gap-2">
        <ViewReportLink
          r={r}
          className="inline-flex items-center gap-1 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
        >
          Report
          <ArrowRight className="h-3.5 w-3.5" />
        </ViewReportLink>
        <RetakeLink
          r={r}
          className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1.5 text-xs font-medium text-foreground hover:border-primary/40 hover:text-primary"
        >
          <Repeat className="h-3.5 w-3.5" />
        </RetakeLink>
      </div>
    </div>
  );
}
