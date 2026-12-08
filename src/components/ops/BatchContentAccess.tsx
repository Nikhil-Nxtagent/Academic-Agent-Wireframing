/**
 * Per-batch content release control.
 *
 * Universities either leave a subject fully open, make the batch move through
 * it linearly, or hand-release chapters and topics alongside their teaching
 * calendar. The chapter/topic tree shown here is the same one students see, so
 * whatever is ticked open matches their Study, Practice and Assessments tabs.
 */
import { useMemo, useState } from "react";
import {
  CalendarClock, ChevronRight, Copy, ListOrdered, Lock, Unlock, UnlockKeyhole,
} from "lucide-react";
import { SectionCard } from "@/components/admin/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { useStore, type Batch, type ContentAccessMode, type StoreData } from "@/data/mockStore";
import { getAcademicSubjectDetail } from "@/components/academic/subject-detail";

type TreeChapter = { id: string; name: string; topics: { id: string; name: string }[] };

/** The chapter/topic tree the students of this subject actually see. */
export function accessTree(data: StoreData, subjectId: string): TreeChapter[] {
  const academicId = data.subjectMeta.find((m) => m.subjectId === subjectId)?.academicSubjectId;
  const detail = academicId ? getAcademicSubjectDetail(academicId) : null;
  if (detail) {
    return detail.chapters.map((c) => ({
      id: c.id,
      name: c.name,
      topics: c.topics.map((t) => ({ id: t.id, name: t.name })),
    }));
  }
  return data.chapters
    .filter((c) => c.subjectId === subjectId)
    .sort((a, b) => a.order - b.order)
    .map((c) => ({
      id: c.id,
      name: c.name,
      topics: data.topics.filter((t) => t.chapterId === c.id).map((t) => ({ id: t.id, name: t.name })),
    }));
}

const MODES: { value: ContentAccessMode; label: string; hint: string; icon: typeof Unlock }[] = [
  { value: "open", label: "Open", hint: "Everything available from day one", icon: Unlock },
  { value: "sequential", label: "Sequential", hint: "Unlocks one topic at a time", icon: ListOrdered },
  { value: "scheduled", label: "Scheduled", hint: "You open chapters and topics", icon: CalendarClock },
];

export function BatchContentAccessCard({ batch }: { batch: Batch }) {
  const { data } = useStore();
  const subjects = data.subjects.filter((s) => batch.subjectIds.includes(s.id));

  return (
    <SectionCard title="Content access" iconTone="purple">
      <p className="mb-3 text-xs text-muted-foreground">
        Decide how much of each subject this batch can reach. Open keeps everything available;
        Sequential makes students finish a topic before the next one appears; Scheduled means
        nothing opens until you open it.
      </p>
      {subjects.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Enrol this batch into a subject first — access rules are set per subject.
        </p>
      ) : (
        <div className="space-y-3">
          {subjects.map((s) => (
            <SubjectAccessRow key={s.id} batch={batch} subjectId={s.id} subjectLabel={`${s.code} — ${s.name}`} />
          ))}
        </div>
      )}
    </SectionCard>
  );
}

function SubjectAccessRow({
  batch,
  subjectId,
  subjectLabel,
}: {
  batch: Batch;
  subjectId: string;
  subjectLabel: string;
}) {
  const { data, batchAccess, saveBatchAccess, setTopicRelease, setChapterRelease, copyBatchAccess } =
    useStore();
  const access = batchAccess(batch.id, subjectId);
  const mode: ContentAccessMode = access?.mode ?? "open";
  const [expanded, setExpanded] = useState(false);
  const [copyOpen, setCopyOpen] = useState(false);
  const [copyTargets, setCopyTargets] = useState<string[]>([]);

  const tree = useMemo(() => accessTree(data, subjectId), [data, subjectId]);
  const releases = data.topicReleases.filter((r) => r.batchId === batch.id && r.subjectId === subjectId);
  const releaseMap = new Map(releases.map((r) => [r.topicId ?? r.chapterId, r]));
  const totalTopics = tree.reduce((n, c) => n + c.topics.length, 0);
  const openTopics = tree.reduce(
    (n, c) => n + c.topics.filter((t) => releaseMap.get(t.id)?.open).length,
    0,
  );

  const otherBatches = data.batches.filter((b) => b.id !== batch.id && b.subjectIds.includes(subjectId));

  return (
    <div className="rounded-xl border bg-card">
      <div className="flex flex-wrap items-center gap-2 p-3">
        <span className="min-w-0 flex-1 truncate text-sm font-medium">{subjectLabel}</span>
        {mode === "scheduled" && (
          <Badge variant="secondary" className="tabular-nums">
            {openTopics} of {totalTopics} topics open
          </Badge>
        )}
        <div className="flex items-center gap-1 rounded-lg border p-1">
          {MODES.map((m) => {
            const Icon = m.icon;
            const active = m.value === mode;
            return (
              <button
                key={m.value}
                type="button"
                title={m.hint}
                onClick={() => {
                  saveBatchAccess(batch.id, subjectId, { mode: m.value });
                  if (m.value !== "open") setExpanded(true);
                }}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors",
                  active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted",
                )}
              >
                <Icon className="h-3.5 w-3.5" /> {m.label}
              </button>
            );
          })}
        </div>
        {mode !== "open" && (
          <Button variant="ghost" size="sm" className="gap-1.5" onClick={() => setExpanded((v) => !v)}>
            <ChevronRight className={cn("h-4 w-4 transition-transform", expanded && "rotate-90")} />
            Settings
          </Button>
        )}
        {mode !== "open" && otherBatches.length > 0 && (
          <Button
            variant="ghost"
            size="sm"
            className="gap-1.5"
            onClick={() => { setCopyTargets([]); setCopyOpen(true); }}
          >
            <Copy className="h-4 w-4" /> Copy
          </Button>
        )}
      </div>

      {mode === "open" && (
        <p className="border-t px-3 py-2 text-xs text-muted-foreground">
          Students in this batch see every chapter, topic, practice set and assessment.
        </p>
      )}

      {expanded && mode === "sequential" && (
        <div className="space-y-3 border-t p-3">
          <p className="text-xs text-muted-foreground">
            A topic counts as finished when the rules below are met. The next topic then opens
            automatically, and a chapter opens once the previous one is done.
          </p>
          <Label className="flex items-center gap-3 rounded-lg border p-2.5 text-sm">
            <Switch
              checked={access?.requireMaterials ?? true}
              onCheckedChange={(v) => saveBatchAccess(batch.id, subjectId, { requireMaterials: v })}
            />
            Require the lesson / materials to be completed
          </Label>
          <Label className="flex items-center gap-3 rounded-lg border p-2.5 text-sm">
            <Switch
              checked={access?.requirePractice ?? true}
              onCheckedChange={(v) => saveBatchAccess(batch.id, subjectId, { requirePractice: v })}
            />
            Require a practice attempt at or above the pass mark
          </Label>
          <div className="flex items-center gap-3 rounded-lg border p-2.5 text-sm">
            <span className="flex-1">Pass mark</span>
            <Input
              type="number"
              min={0}
              max={100}
              className="h-8 w-24"
              value={access?.passMark ?? 60}
              onChange={(e) =>
                saveBatchAccess(batch.id, subjectId, {
                  passMark: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                })
              }
            />
            <span className="text-muted-foreground">%</span>
          </div>
          <Label className="flex items-center gap-3 rounded-lg border p-2.5 text-sm">
            <Switch
              checked={access?.gateAssessments ?? true}
              onCheckedChange={(v) => saveBatchAccess(batch.id, subjectId, { gateAssessments: v })}
            />
            Lock a chapter's assessments until its topics are done
          </Label>
        </div>
      )}

      {expanded && mode === "scheduled" && (
        <div className="space-y-2 border-t p-3">
          <Label className="flex items-center gap-3 rounded-lg border p-2.5 text-sm">
            <Switch
              checked={access?.gateAssessments ?? true}
              onCheckedChange={(v) => saveBatchAccess(batch.id, subjectId, { gateAssessments: v })}
            />
            Lock assessments of chapters that are still closed
          </Label>
          {tree.length === 0 && (
            <p className="text-sm text-muted-foreground">This subject has no chapters yet.</p>
          )}
          {tree.map((c) => {
            const openCount = c.topics.filter((t) => releaseMap.get(t.id)?.open).length;
            return (
              <div key={c.id} className="rounded-lg border">
                <div className="flex flex-wrap items-center gap-2 border-b bg-muted/40 px-3 py-2">
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">{c.name}</span>
                  <span className="text-xs tabular-nums text-muted-foreground">
                    {openCount}/{c.topics.length} open
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 gap-1.5 text-xs"
                    onClick={() =>
                      setChapterRelease({
                        batchId: batch.id,
                        subjectId,
                        chapterId: c.id,
                        topicIds: c.topics.map((t) => t.id),
                        open: true,
                      })
                    }
                  >
                    <UnlockKeyhole className="h-3.5 w-3.5" /> Open all
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 gap-1.5 text-xs"
                    onClick={() =>
                      setChapterRelease({
                        batchId: batch.id,
                        subjectId,
                        chapterId: c.id,
                        topicIds: c.topics.map((t) => t.id),
                        open: false,
                      })
                    }
                  >
                    <Lock className="h-3.5 w-3.5" /> Close all
                  </Button>
                </div>
                <ul className="divide-y">
                  {c.topics.map((t) => {
                    const row = releaseMap.get(t.id);
                    return (
                      <li key={t.id} className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm">
                        <Switch
                          checked={!!row?.open}
                          onCheckedChange={(v) =>
                            setTopicRelease({
                              batchId: batch.id,
                              subjectId,
                              chapterId: c.id,
                              topicId: t.id,
                              open: v,
                              opensAt: row?.opensAt,
                            })
                          }
                        />
                        <span className="min-w-0 flex-1 truncate">{t.name}</span>
                        <Input
                          type="date"
                          className="h-8 w-40"
                          title="Opens by itself on this date"
                          value={row?.opensAt ?? ""}
                          onChange={(e) =>
                            setTopicRelease({
                              batchId: batch.id,
                              subjectId,
                              chapterId: c.id,
                              topicId: t.id,
                              open: !!row?.open,
                              opensAt: e.target.value || undefined,
                            })
                          }
                        />
                      </li>
                    );
                  })}
                  {c.topics.length === 0 && (
                    <li className="px-3 py-2 text-sm text-muted-foreground">No topics in this chapter.</li>
                  )}
                </ul>
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={copyOpen} onOpenChange={setCopyOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Copy these access rules</DialogTitle>
          </DialogHeader>
          <div className="max-h-[45vh] space-y-1.5 overflow-y-auto">
            {otherBatches.map((b) => (
              <Label key={b.id} className="flex items-center gap-2 rounded-lg border p-2 text-sm">
                <Checkbox
                  checked={copyTargets.includes(b.id)}
                  onCheckedChange={(v) =>
                    setCopyTargets((p) => (v ? [...p, b.id] : p.filter((id) => id !== b.id)))
                  }
                />
                {b.name}
              </Label>
            ))}
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setCopyOpen(false)}>Cancel</Button>
            <Button
              onClick={() => {
                if (copyTargets.length) copyBatchAccess(batch.id, subjectId, copyTargets);
                setCopyOpen(false);
              }}
            >
              Apply to {copyTargets.length || ""} batch{copyTargets.length === 1 ? "" : "es"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
