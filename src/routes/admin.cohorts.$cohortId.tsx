import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type ComponentType } from "react";
import { ArrowLeft, Plus, Trash2, X, Folder, FolderOpen, FileText, Link2, Video, Image, Mic, Presentation, FileQuestion, Check, Clock, ChevronLeft, ChevronRight, Calendar, AlertTriangle, ListTodo, Users, CircleDashed, TrendingUp, UserPlus, Search } from "lucide-react";
import { toast } from "sonner";
import { SectionCard } from "@/components/admin/common";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Popover, PopoverContent, PopoverTrigger,
} from "@/components/ui/popover";
import { GradePill, scoreToGrade, type Grade } from "@/components/admin/GradePill";
import { StudentExplorer } from "@/components/admin/StudentExplorer";
import {
  useStore, attemptsInSemester, type CohortActionStatus, type LibraryItem, type LibraryFolder,
} from "@/data/mockStore";
import { cn } from "@/lib/utils";

const GRADE_ORDER: Grade[] = ["A", "B", "C", "D", "E"];
const GRADE_RANK: Record<Grade, number> = { A: 0, B: 1, C: 2, D: 3, E: 4 };

export const Route = createFileRoute("/admin/cohorts/$cohortId")({
  head: () => ({ meta: [{ title: "Cohort — Faculty" }] }),
  component: CohortDetailPage,
});

function CohortDetailPage() {
  const { cohortId } = Route.useParams();
  const navigate = useNavigate();
  const {
    data, currentUser, currentSemesterId,
    renameCohort, removeStudentFromCohort, addStudentsToCohort, deleteCohort,
    addCohortAction, updateCohortAction, deleteCohortAction,
    assignToCohort, unassignFromCohort,
  } = useStore();

  const cohort = data.cohorts.find((c) => c.id === cohortId && c.facultyId === currentUser.id);

  if (!cohort) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-16 text-center">
        <p className="text-muted-foreground">Cohort not found.</p>
        <Button asChild variant="outline" className="mt-4">
          <Link to="/admin/cohorts">Back to cohorts</Link>
        </Button>
      </div>
    );
  }

  const isDefault = cohort.kind !== "custom";

  // Student summaries (current semester, faculty's subjects)
  const subSet = new Set(currentUser.assignments.subjectIds ?? []);
  const curAttempts = attemptsInSemester(currentUser, data, currentSemesterId);
  const studentRows = useMemo(() => {
    return cohort.studentIds.map((sid) => {
      const stu = data.students.find((s) => s.id === sid);
      if (!stu) return null;
      const stuAttempts = curAttempts.filter((a) => a.studentId === sid);
      const scored = stuAttempts.map((a) => a.score).filter((v): v is number => v != null);
      const avg = scored.length ? Math.round(scored.reduce((s, n) => s + n, 0) / scored.length) : null;
      const subjectCount = stu.enrolledSubjectIds.filter((id) => subSet.has(id)).length;
      const sectionName = data.sections.find((s) => s.id === stu.sectionId)?.name ?? "—";
      return {
        id: sid,
        student: stu,
        sectionName,
        subjectCount,
        avgScore: avg,
        grade: avg != null ? scoreToGrade(avg) : null,
        assessments: stuAttempts.length,
      };
    }).filter((x): x is NonNullable<typeof x> => x != null);
  }, [cohort.studentIds, data.students, data.sections, curAttempts, subSet]);

  // Actions
  const actions = useMemo(
    () => data.cohortActions.filter((a) => a.cohortId === cohort.id),
    [data.cohortActions, cohort.id],
  );

  // Assigned materials
  const assignments = useMemo(
    () => data.cohortAssignments.filter((a) => a.cohortId === cohort.id),
    [data.cohortAssignments, cohort.id],
  );

  // Students pagination
  const PAGE_SIZE = 10;
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(studentRows.length / PAGE_SIZE));
  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);
  const pagedStudents = useMemo(
    () => studentRows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [studentRows, page],
  );
  const showingFrom = studentRows.length === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const showingTo = Math.min(page * PAGE_SIZE, studentRows.length);

  // Action summary + sorted list
  const now = Date.now();
  const actionStats = useMemo(() => {
    const total = actions.length;
    const planned = actions.filter((a) => a.status === "planned").length;
    const inProgress = actions.filter((a) => a.status === "in_progress").length;
    const done = actions.filter((a) => a.status === "done").length;
    const overdue = actions.filter(
      (a) => a.status !== "done" && a.dueDate && new Date(a.dueDate).getTime() < now,
    ).length;
    const pct = total === 0 ? 0 : Math.round((done / total) * 100);
    return { total, planned, inProgress, done, overdue, pct };
  }, [actions, now]);

  const sortedActions = useMemo(() => {
    const statusRank: Record<CohortActionStatus, number> = { in_progress: 0, planned: 1, done: 2 };
    return [...actions].sort((a, b) => {
      const sr = statusRank[a.status] - statusRank[b.status];
      if (sr !== 0) return sr;
      const ad = a.dueDate ? new Date(a.dueDate).getTime() : Infinity;
      const bd = b.dueDate ? new Date(b.dueDate).getTime() : Infinity;
      if (ad !== bd) return ad - bd;
      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    });
  }, [actions]);

  // Action pagination
  const ACTION_PAGE_SIZE = 5;
  const [actionPage, setActionPage] = useState(1);
  const actionTotalPages = Math.max(1, Math.ceil(sortedActions.length / ACTION_PAGE_SIZE));
  useEffect(() => {
    if (actionPage > actionTotalPages) setActionPage(actionTotalPages);
  }, [actionPage, actionTotalPages]);
  const pagedActions = useMemo(
    () => sortedActions.slice((actionPage - 1) * ACTION_PAGE_SIZE, actionPage * ACTION_PAGE_SIZE),
    [sortedActions, actionPage],
  );
  const actionFrom = sortedActions.length === 0 ? 0 : (actionPage - 1) * ACTION_PAGE_SIZE + 1;
  const actionTo = Math.min(actionPage * ACTION_PAGE_SIZE, sortedActions.length);

  // Rename
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(cohort.name);

  // Add action form
  const [actionOpen, setActionOpen] = useState(false);
  const [actionTitle, setActionTitle] = useState("");
  const [actionNotes, setActionNotes] = useState("");
  const [actionDue, setActionDue] = useState("");

  const submitAction = () => {
    const t = actionTitle.trim();
    if (!t) return;
    addCohortAction({
      cohortId: cohort.id,
      title: t,
      notes: actionNotes.trim() || undefined,
      dueDate: actionDue || undefined,
    });
    setActionTitle("");
    setActionNotes("");
    setActionDue("");
    setActionOpen(false);
  };

  // Add students dialog
  const [addStudentsOpen, setAddStudentsOpen] = useState(false);
  const [selectedStudentIds, setSelectedStudentIds] = useState<Set<string>>(new Set());
  const existingSet = useMemo(() => new Set(cohort.studentIds), [cohort.studentIds]);

  const resetAddStudentsDialog = () => {
    setSelectedStudentIds(new Set());
  };

  const submitAddStudents = () => {
    const ids = [...selectedStudentIds];
    if (ids.length === 0) return;
    addStudentsToCohort(cohort.id, ids);
    toast.success(`Added ${ids.length} student${ids.length === 1 ? "" : "s"}`);
    resetAddStudentsDialog();
    setAddStudentsOpen(false);
    setPage(1);
  };

  const handleDeleteCohort = () => {
    if (!confirm(`Delete cohort "${cohort.name}"? This cannot be undone.`)) return;
    deleteCohort(cohort.id);
    toast.success("Cohort deleted");
    navigate({ to: "/admin/cohorts" });
  };

  const kindLabel = cohort.kind === "custom" ? "Custom" : cohort.kind === "section" ? "Section" : "Subject";

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <div className="mb-4">
        <Button asChild variant="ghost" size="sm" className="gap-2 -ml-2">
          <Link to="/admin/cohorts"><ArrowLeft className="h-4 w-4" /> Back to cohorts</Link>
        </Button>
      </div>

      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          {editingName && !isDefault ? (
            <div className="flex items-center gap-2">
              <Input
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                className="h-9 w-80"
                autoFocus
              />
              <Button
                size="sm"
                onClick={() => {
                  if (nameDraft.trim()) {
                    renameCohort(cohort.id, nameDraft.trim());
                    toast.success("Cohort renamed");
                  }
                  setEditingName(false);
                }}
              >
                Save
              </Button>
              <Button size="sm" variant="ghost" onClick={() => { setNameDraft(cohort.name); setEditingName(false); }}>
                Cancel
              </Button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-semibold">{cohort.name}</h1>
              <Badge variant="secondary" className="text-[10px] uppercase tracking-wider">{kindLabel}</Badge>
              {!isDefault && (
                <Button variant="ghost" size="sm" onClick={() => setEditingName(true)}>Rename</Button>
              )}
            </div>
          )}
          <p className="mt-1 text-sm text-muted-foreground">
            {cohort.description ?? `${cohort.studentIds.length} students`}
          </p>
        </div>
        {!isDefault && (
          <Button variant="outline" size="sm" className="gap-2 text-accent-coral" onClick={handleDeleteCohort}>
            <Trash2 className="h-4 w-4" /> Delete cohort
          </Button>
        )}
      </div>


      <div className="grid gap-6 lg:grid-cols-3">
        {/* Main column: Action plan first, then Students */}
        <div className="lg:col-span-2 space-y-6">
          {/* Action plan timeline */}
          <SectionCard
            title="Action plan"
            icon={<ListTodo className="h-4 w-4" />}
            iconTone="indigo"
            action={
              <Button size="sm" className="gap-2" onClick={() => setActionOpen(true)}>
                <Plus className="h-4 w-4" /> Add action
              </Button>
            }
          >
            {actions.length === 0 ? (
              <div className="rounded-lg border border-dashed bg-muted/30 py-10 text-center">
                <ListTodo className="mx-auto h-8 w-8 text-muted-foreground/60" />
                <p className="mt-2 text-sm text-muted-foreground">
                  No actions planned yet. Capture next steps for this cohort here.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Summary */}
                <div className="rounded-lg border bg-muted/30 p-4">
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <StatTile label="Planned" value={actionStats.planned} tone="indigo" icon={CircleDashed} />
                    <StatTile label="In progress" value={actionStats.inProgress} tone="yellow" icon={Clock} />
                    <StatTile label="Done" value={actionStats.done} tone="green" icon={Check} />
                    <StatTile label="Overdue" value={actionStats.overdue} tone="coral" icon={AlertTriangle} dim={actionStats.overdue === 0} />
                  </div>
                  <div className="mt-4">
                    <div className="mb-1.5 flex items-center justify-between text-[11px] text-muted-foreground">
                      <span className="inline-flex items-center gap-1.5">
                        <TrendingUp className="h-3 w-3" /> Completion
                      </span>
                      <span className="tabular-nums">
                        <span className="font-medium text-foreground">{actionStats.done}</span>/{actionStats.total} · {actionStats.pct}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-border/60">
                      <div
                        className="h-full bg-accent-green transition-all"
                        style={{ width: `${actionStats.pct}%` }}
                      />
                    </div>
                  </div>
                </div>


                {/* Action cards */}
                <ul className="space-y-2">
                  {pagedActions.map((a) => {
                    const isOverdue =
                      a.status !== "done" && !!a.dueDate && new Date(a.dueDate).getTime() < now;
                    const StatusIcon =
                      a.status === "done" ? Check
                      : a.status === "in_progress" ? Clock
                      : isOverdue ? AlertTriangle
                      : ListTodo;
                    const iconColor =
                      a.status === "done" ? "text-accent-green"
                      : a.status === "in_progress" ? "text-accent-yellow"
                      : isOverdue ? "text-accent-coral"
                      : "text-muted-foreground";
                    return (
                      <li
                        key={a.id}
                        className="group rounded-lg border bg-card transition-colors hover:bg-muted/40"
                      >
                        <div className="flex items-start gap-3 p-3">
                          <StatusIcon className={cn("mt-0.5 h-4 w-4 shrink-0", iconColor)} />

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={cn(
                                  "font-medium",
                                  a.status === "done" && "line-through text-muted-foreground",
                                )}
                              >
                                {a.title}
                              </span>
                              {a.dueDate && (
                                <Badge
                                  variant="secondary"
                                  className={cn(
                                    "gap-1 px-1.5 py-0 text-[10px] font-normal",
                                    isOverdue && "bg-accent-coral/10 text-accent-coral",
                                  )}
                                >
                                  <Calendar className="h-3 w-3" />
                                  {new Date(a.dueDate).toLocaleDateString()}
                                  {isOverdue && " · Overdue"}
                                </Badge>
                              )}
                            </div>
                            {a.notes && (
                              <p className="mt-1 text-xs text-muted-foreground">{a.notes}</p>
                            )}
                            {a.status === "done" && (
                              <div className="mt-2">
                                <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">
                                  Outcome
                                </Label>
                                <Textarea
                                  value={a.outcome ?? ""}
                                  onChange={(e) => updateCohortAction(a.id, { outcome: e.target.value })}
                                  placeholder="What happened? What was the result?"
                                  rows={2}
                                  className="mt-1 text-sm"
                                />
                              </div>
                            )}
                          </div>
                          <Select
                            value={a.status}
                            onValueChange={(v) =>
                              updateCohortAction(a.id, { status: v as CohortActionStatus })
                            }
                          >
                            <SelectTrigger className="h-8 w-32 shrink-0">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="planned">Planned</SelectItem>
                              <SelectItem value="in_progress">In progress</SelectItem>
                              <SelectItem value="done">Done</SelectItem>
                            </SelectContent>
                          </Select>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 shrink-0 text-muted-foreground hover:text-accent-coral"
                            onClick={() => deleteCohortAction(a.id)}
                            aria-label="Delete action"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </li>
                    );
                  })}
                </ul>

                {sortedActions.length > ACTION_PAGE_SIZE && (
                  <div className="flex items-center justify-between border-t pt-3 text-xs text-muted-foreground">
                    <span>
                      Showing <span className="font-medium text-foreground">{actionFrom}</span>–
                      <span className="font-medium text-foreground">{actionTo}</span> of{" "}
                      <span className="font-medium text-foreground">{sortedActions.length}</span>
                    </span>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 gap-1 px-2"
                        disabled={actionPage <= 1}
                        onClick={() => setActionPage((p) => Math.max(1, p - 1))}
                      >
                        <ChevronLeft className="h-3.5 w-3.5" /> Prev
                      </Button>
                      <span className="tabular-nums">
                        Page {actionPage} of {actionTotalPages}
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 gap-1 px-2"
                        disabled={actionPage >= actionTotalPages}
                        onClick={() => setActionPage((p) => Math.min(actionTotalPages, p + 1))}
                      >
                        Next <ChevronRight className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </SectionCard>

          {/* Students */}
          <SectionCard
            title={`Students (${studentRows.length})`}
            icon={<Users className="h-4 w-4" />}
            iconTone="purple"
            action={
              !isDefault && (
                <Button size="sm" className="gap-2" onClick={() => setAddStudentsOpen(true)}>
                  <UserPlus className="h-4 w-4" /> Add students
                </Button>
              )
            }
          >
            {studentRows.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No students in this cohort.</p>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-muted/60">
                      <tr className="border-b-2 border-border">
                        <th className="px-2 py-2 text-left text-[11px] font-semibold uppercase tracking-wider">Name</th>
                        <th className="px-2 py-2 text-left text-[11px] font-semibold uppercase tracking-wider">Section</th>
                        <th className="px-2 py-2 text-right text-[11px] font-semibold uppercase tracking-wider">Subjects</th>
                        <th className="px-2 py-2 text-right text-[11px] font-semibold uppercase tracking-wider">Assessments</th>
                        <th className="px-2 py-2 text-right text-[11px] font-semibold uppercase tracking-wider">Score</th>
                        <th className="px-2 py-2 text-left text-[11px] font-semibold uppercase tracking-wider">Grade</th>
                        {!isDefault && <th className="w-10 px-2 py-2" />}
                      </tr>
                    </thead>
                    <tbody>
                      {pagedStudents.map((r) => (
                        <tr key={r.id} className="border-b last:border-0 hover:bg-muted/30">
                          <td className="px-2 py-2 text-sm">
                            <div className="font-medium">{r.student.name}</div>
                            <div className="text-xs text-muted-foreground">{r.student.email}</div>
                          </td>
                          <td className="px-2 py-2 text-sm">{r.sectionName}</td>
                          <td className="px-2 py-2 text-right text-sm tabular-nums">{r.subjectCount}</td>
                          <td className="px-2 py-2 text-right text-sm tabular-nums">{r.assessments}</td>
                          <td className="px-2 py-2 text-right text-sm font-bold tabular-nums">
                            {r.avgScore != null ? `${r.avgScore}%` : "—"}
                          </td>
                          <td className="px-2 py-2"><GradePill grade={r.grade} size="sm" /></td>
                          {!isDefault && (
                            <td className="px-2 py-2">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-muted-foreground hover:text-accent-coral"
                                onClick={() => removeStudentFromCohort(cohort.id, r.id)}
                                aria-label="Remove from cohort"
                                title="Remove from cohort"
                              >
                                <X className="h-4 w-4" />
                              </Button>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {studentRows.length > PAGE_SIZE && (
                  <div className="mt-3 flex items-center justify-between border-t pt-3 text-xs text-muted-foreground">
                    <span>
                      Showing <span className="font-medium text-foreground">{showingFrom}</span>–
                      <span className="font-medium text-foreground">{showingTo}</span> of{" "}
                      <span className="font-medium text-foreground">{studentRows.length}</span>
                    </span>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 gap-1 px-2"
                        disabled={page <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                      >
                        <ChevronLeft className="h-3.5 w-3.5" /> Prev
                      </Button>
                      <span className="tabular-nums">
                        Page {page} of {totalPages}
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 gap-1 px-2"
                        disabled={page >= totalPages}
                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      >
                        Next <ChevronRight className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                )}
              </>
            )}
          </SectionCard>
        </div>


        {/* Materials side panel */}
        <div className="space-y-6">
          <AssignedMaterialsPanel
            assignments={assignments}
            onUnassign={unassignFromCohort}
            onAssign={(t, id) => assignToCohort(cohort.id, t, id)}
          />

        </div>
      </div>

      {/* Add action dialog */}
      <Dialog open={actionOpen} onOpenChange={setActionOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add action</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="act-title">Title</Label>
              <Input
                id="act-title"
                value={actionTitle}
                onChange={(e) => setActionTitle(e.target.value)}
                placeholder="e.g. Schedule remedial session on Recursion"
                autoFocus
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="act-notes">Notes</Label>
              <Textarea
                id="act-notes"
                value={actionNotes}
                onChange={(e) => setActionNotes(e.target.value)}
                placeholder="Context, plan, who's involved…"
                rows={3}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="act-due">Due date</Label>
              <Input
                id="act-due"
                type="date"
                value={actionDue}
                onChange={(e) => setActionDue(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setActionOpen(false)}>Cancel</Button>
            <Button onClick={submitAction} disabled={!actionTitle.trim()}>Add action</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add students dialog */}
      <Dialog
        open={addStudentsOpen}
        onOpenChange={(o) => {
          setAddStudentsOpen(o);
          if (!o) resetAddStudentsDialog();
        }}
      >
        <DialogContent className="flex h-[92vh] max-h-[92vh] w-[95vw] max-w-[1200px] flex-col">
          <DialogHeader>
            <DialogTitle>Add students to {cohort.name}</DialogTitle>
          </DialogHeader>
          <div className="min-h-0 flex-1 overflow-y-auto pr-1">
            <StudentExplorer
              mode="picker"
              excludeStudentIds={existingSet}
              selectedIds={selectedStudentIds}
              onSelectedIdsChange={setSelectedStudentIds}
            />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setAddStudentsOpen(false)}>Cancel</Button>
            <Button onClick={submitAddStudents} disabled={selectedStudentIds.size === 0}>
              Add{selectedStudentIds.size > 0 ? ` (${selectedStudentIds.size})` : ""}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function AssignedMaterialsPanel({
  assignments, onUnassign, onAssign,
}: {
  assignments: ReturnType<typeof useStore>["data"]["cohortAssignments"];
  onUnassign: (id: string) => void;
  onAssign: (t: "folder" | "item", id: string) => void;
}) {
  const { data, currentUser } = useStore();
  const myFolders = data.libraryFolders.filter((f) => f.facultyId === currentUser.id);
  const myItems = data.libraryItems.filter((it) => it.facultyId === currentUser.id);

  const assignedFolderIds = new Set(assignments.filter((a) => a.targetType === "folder").map((a) => a.targetId));
  const assignedItemIds = new Set(assignments.filter((a) => a.targetType === "item").map((a) => a.targetId));

  return (
    <SectionCard
      title="Assigned materials"
      icon={<FolderOpen className="h-4 w-4" />}
      iconTone="yellow"
      action={
        <Popover>
          <PopoverTrigger asChild>
            <Button size="sm" className="gap-2"><Plus className="h-4 w-4" /> Assign</Button>
          </PopoverTrigger>
          <PopoverContent className="w-80 p-0" align="end">
            <div className="max-h-80 overflow-y-auto p-2 text-sm">
              {myFolders.length === 0 && myItems.length === 0 && (
                <p className="px-2 py-3 text-center text-xs text-muted-foreground">
                  Your library is empty. Add materials in the Library tab first.
                </p>
              )}
              {myFolders.length > 0 && (
                <>
                  <div className="px-2 pt-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Folders</div>
                  {myFolders.map((f) => {
                    const isAssigned = assignedFolderIds.has(f.id);
                    return (
                      <button
                        key={f.id}
                        type="button"
                        disabled={isAssigned}
                        onClick={() => onAssign("folder", f.id)}
                        className={cn(
                          "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left hover:bg-muted",
                          isAssigned && "opacity-50",
                        )}
                      >
                        <Folder className="h-4 w-4 text-accent-purple" />
                        <span className="flex-1 truncate">{f.name}</span>
                        {isAssigned && <span className="text-[10px] text-muted-foreground">Assigned</span>}
                      </button>
                    );
                  })}
                </>
              )}
              {myItems.length > 0 && (
                <>
                  <div className="mt-2 px-2 pt-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Items</div>
                  {myItems.map((it) => {
                    const isAssigned = assignedItemIds.has(it.id);
                    return (
                      <button
                        key={it.id}
                        type="button"
                        disabled={isAssigned}
                        onClick={() => onAssign("item", it.id)}
                        className={cn(
                          "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left hover:bg-muted",
                          isAssigned && "opacity-50",
                        )}
                      >
                        <ItemIcon kind={it.kind} />
                        <span className="flex-1 truncate">{it.name}</span>
                        {isAssigned && <span className="text-[10px] text-muted-foreground">Assigned</span>}
                      </button>
                    );
                  })}
                </>
              )}
            </div>
          </PopoverContent>
        </Popover>
      }
    >
      {assignments.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          Nothing assigned yet. Pick from your library to share with this cohort.
        </p>
      ) : (
        <ul className="space-y-2">
          {assignments.map((a) => {
            const folder: LibraryFolder | undefined =
              a.targetType === "folder" ? data.libraryFolders.find((f) => f.id === a.targetId) : undefined;
            const item: LibraryItem | undefined =
              a.targetType === "item" ? data.libraryItems.find((it) => it.id === a.targetId) : undefined;
            const name = folder?.name ?? item?.name ?? "(deleted)";
            return (
              <li key={a.id} className="flex items-center gap-2 rounded-md border bg-card px-3 py-2 text-sm">
                {a.targetType === "folder" ? (
                  <Folder className="h-4 w-4 text-accent-purple" />
                ) : (
                  <ItemIcon kind={item?.kind ?? "other"} />
                )}
                <span className="flex-1 truncate">{name}</span>
                <Badge variant="secondary" className="text-[10px] uppercase">
                  {a.targetType}
                </Badge>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 text-muted-foreground hover:text-accent-coral"
                  onClick={() => onUnassign(a.id)}
                  aria-label="Unassign"
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </SectionCard>
  );
}

function ItemIcon({ kind }: { kind: LibraryItem["kind"] }) {
  const Icon =
    kind === "pdf" ? FileText :
    kind === "ppt" ? Presentation :
    kind === "video" ? Video :
    kind === "image" || kind === "poster" ? Image :
    kind === "voice" ? Mic :
    kind === "link" ? Link2 :
    FileQuestion;
  return <Icon className="h-4 w-4 text-muted-foreground" />;
}

function StatTile({
  label, value, tone, icon: Icon, dim = false,
}: {
  label: string;
  value: number;
  tone: "indigo" | "green" | "yellow" | "coral";
  icon: ComponentType<{ className?: string }>;
  dim?: boolean;
}) {
  const chipCls =
    tone === "green" ? "bg-accent-green/10 text-accent-green"
    : tone === "yellow" ? "bg-accent-yellow/10 text-accent-yellow"
    : tone === "coral" ? "bg-accent-coral/10 text-accent-coral"
    : "bg-accent-indigo/10 text-accent-indigo";
  return (
    <div
      className={cn(
        "flex items-center gap-2.5 rounded-lg border bg-card px-3 py-2.5 transition-colors",
        dim && "opacity-60",
      )}
    >
      <div className={cn("flex h-7 w-7 items-center justify-center rounded-md", chipCls)}>
        <Icon className="h-3.5 w-3.5" />
      </div>
      <div className="min-w-0">
        <div className="text-lg font-semibold leading-none tabular-nums">{value}</div>
        <div className="mt-1 text-[11px] text-muted-foreground">{label}</div>
      </div>
    </div>
  );
}
