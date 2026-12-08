import { Fragment, useEffect, useMemo, useState } from "react";
import { Search, FileDown, Clock, ChevronRight, Users, GraduationCap } from "lucide-react";
import { toast } from "sonner";
import { SectionCard } from "@/components/admin/common";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  useStore, visibleSubjectIds, visibleStudents, attemptsInSemester, topicScoresFor,
} from "@/data/mockStore";
import { cn } from "@/lib/utils";
import { GradePill, scoreToGrade, type Grade } from "@/components/admin/GradePill";
import { exportStudentsXlsx } from "@/lib/exportStudentsXlsx";
import { CreateCohortDialog } from "@/components/admin/CreateCohortDialog";
import {
  DeanScopeFilters, useDeanScopeState,
  scopedDepartmentIds, scopedSubjectIds,
} from "@/components/admin/DeanScopeFilters";

const GRADE_ORDER: Grade[] = ["A", "B", "C", "D", "E"];
const GRADE_RANK: Record<Grade, number> = { A: 0, B: 1, C: 2, D: 3, E: 4 };

export type StudentExplorerMode = "page" | "picker";

/** A student counts as at-risk in a subject when their learning completion is below this. */
export const AT_RISK_COMPLETION_BELOW = 50;
/** A score below this counts as weak (matches the Assessments "Weak (<60%)" column). */
export const WEAK_SCORE_BELOW = 60;

export interface StudentExplorerFilters {
  subjectId?: string;
  chapterId?: string;
  topicId?: string;
  sectionId?: string;
  /** "at_risk" = completion below AT_RISK_COMPLETION_BELOW in the subject. */
  risk?: "all" | "at_risk";
  /** Weak-topic label flagged on the student's learning progress. */
  weakTopic?: string;
  /** "weak" = score (or topic score when a topic is picked) below WEAK_SCORE_BELOW. */
  performance?: "all" | "weak";
}

export interface StudentExplorerProps {
  mode: StudentExplorerMode;
  selectedIds: Set<string>;
  onSelectedIdsChange: (s: Set<string>) => void;
  /** Picker mode: students to exclude from the list (e.g. already in cohort). */
  excludeStudentIds?: Set<string>;
  /** Filters pre-applied when the list opens (user can still change them). */
  initialFilters?: StudentExplorerFilters;
  /** Hide the effort summary card (used in pop-up drill-downs). */
  hideEffortCard?: boolean;
}

type SortKey =
  | "score_desc" | "score_asc"
  | "grade_asc" | "grade_desc"
  | "name_asc" | "name_desc"
  | "lastActive_desc"
  | "assessments_desc"
  | "effort_desc" | "effort_asc"
  | "practice_desc"
  | "dept_asc";

function effortTone(v: number | null): "green" | "yellow" | "coral" | "muted" {
  if (v == null) return "muted";
  if (v >= 70) return "green";
  if (v >= 40) return "yellow";
  return "coral";
}
const clamp01 = (n: number) => Math.max(0, Math.min(1, n));

export function StudentExplorer({
  mode,
  selectedIds,
  onSelectedIdsChange,
  excludeStudentIds,
  initialFilters,
  hideEffortCard,
}: StudentExplorerProps) {
  const { data, currentUser, currentSemesterId } = useStore();
  const subIds = visibleSubjectIds(currentUser, data);
  const isDean = currentUser.role === "dean";
  const { scope: deanScope, setScope: setDeanScope } = useDeanScopeState();

  const deanSubSet = useMemo(() => {
    if (!isDean) return null;
    return new Set(scopedSubjectIds(currentUser, data, deanScope));
  }, [isDean, currentUser, data, deanScope]);
  const deanDepSet = useMemo(() => {
    if (!isDean) return null;
    return new Set(scopedDepartmentIds(currentUser, data, deanScope));
  }, [isDean, currentUser, data, deanScope]);

  const subIdsScoped = useMemo(
    () => (deanSubSet ? subIds.filter((id) => deanSubSet.has(id)) : subIds),
    [subIds, deanSubSet],
  );
  const subSet = useMemo(() => new Set(subIdsScoped), [subIdsScoped]);

  const allStudents = visibleStudents(currentUser, data);
  const students = useMemo(() => {
    let list = allStudents;
    if (deanDepSet) list = list.filter((s) => deanDepSet.has(s.departmentId));
    if (excludeStudentIds) list = list.filter((s) => !excludeStudentIds.has(s.id));
    return list;
  }, [allStudents, excludeStudentIds, deanDepSet]);
  const curAttempts = attemptsInSemester(currentUser, data, currentSemesterId);
  const curAssessments = useMemo(
    () => data.assessments.filter((a) => a.semesterId === currentSemesterId && subSet.has(a.subjectId)),
    [data.assessments, currentSemesterId, subSet],
  );

  const [search, setSearch] = useState("");
  const [subjectFilter, setSubjectFilter] = useState<string>(initialFilters?.subjectId ?? "all");
  const [chapterFilter, setChapterFilter] = useState<string>(initialFilters?.chapterId ?? "all");
  const [topicFilter, setTopicFilter] = useState<string>(initialFilters?.topicId ?? "all");
  const [sectionFilter, setSectionFilter] = useState<string>(initialFilters?.sectionId ?? "all");
  const [assessmentFilter, setAssessmentFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [riskFilter, setRiskFilter] = useState<"all" | "at_risk">(initialFilters?.risk ?? "all");
  const [weakTopicFilter, setWeakTopicFilter] = useState<string>(initialFilters?.weakTopic ?? "all");
  const [performanceFilter, setPerformanceFilter] = useState<"all" | "weak">(
    initialFilters?.performance ?? "all",
  );
  const [selectedGrades, setSelectedGrades] = useState<Grade[]>([]);
  const [sortBy, setSortBy] = useState<SortKey>(
    initialFilters?.risk === "at_risk" || initialFilters?.performance === "weak" ? "score_asc" : "score_desc",
  );

  // Cascade resets happen in the change handlers (not effects) so pre-applied
  // chapter/topic filters survive the first render.
  const changeSubject = (v: string) => {
    setSubjectFilter(v);
    setChapterFilter("all");
    setTopicFilter("all");
    setAssessmentFilter("all");
  };
  const changeChapter = (v: string) => {
    setChapterFilter(v);
    setTopicFilter("all");
  };

  const availableSections = useMemo(() => {
    const ids = new Set(students.map((s) => s.sectionId));
    return data.sections.filter((s) => ids.has(s.id));
  }, [students, data.sections]);

  const availableChapters = useMemo(() => {
    if (subjectFilter === "all") return [] as typeof data.chapters;
    return data.chapters.filter((c) => c.subjectId === subjectFilter);
  }, [subjectFilter, data.chapters]);

  const availableTopics = useMemo(() => {
    if (chapterFilter === "all") return [] as typeof data.topics;
    return data.topics.filter((t) => t.chapterId === chapterFilter);
  }, [chapterFilter, data.topics]);

  const availableAssessments = useMemo(() => {
    if (subjectFilter === "all") return [] as typeof curAssessments;
    return curAssessments.filter((a) => a.subjectId === subjectFilter);
  }, [subjectFilter, curAssessments]);

  // Topic-score index (only when a chapter or topic is active)
  const topicScopeActive = chapterFilter !== "all" || topicFilter !== "all";
  const topicScores = useMemo(
    () => (topicScopeActive ? topicScoresFor(currentUser, data, currentSemesterId) : []),
    [topicScopeActive, currentUser, data, currentSemesterId],
  );
  const topicScoreLookup = useMemo(() => {
    if (!topicScopeActive) return null;
    const map = new Map<string, { score: number; grade: Grade } | null>();
    const topicIds = topicFilter !== "all"
      ? new Set([topicFilter])
      : new Set(data.topics.filter((t) => t.chapterId === chapterFilter).map((t) => t.id));
    const grouped = new Map<string, number[]>();
    for (const ts of topicScores) {
      if (!topicIds.has(ts.topicId)) continue;
      const key = `${ts.studentId}::${ts.subjectId}`;
      const arr = grouped.get(key) ?? [];
      arr.push(ts.score);
      grouped.set(key, arr);
    }
    for (const [k, arr] of grouped) {
      const avg = Math.round(arr.reduce((a, b) => a + b, 0) / arr.length);
      map.set(k, { score: avg, grade: scoreToGrade(avg) });
    }
    return map;
  }, [topicScopeActive, topicScores, topicFilter, chapterFilter, data.topics]);

  type Row = {
    key: string;
    student: typeof students[number];
    subjectId: string;
    subjectCode: string;
    subjectName: string;
    sectionName: string;
    status: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";
    lastAt: string | null;
    avgScore: number | null;
    assessmentsTaken: number;
    assessmentsTotal: number;
    grade: Grade | null;
    pass: boolean | null;
    practiceMinutes: number;
    practiceHours: number;
    scoreDelta: number | null;
    effort: number | null;
    atRisk: boolean;
    weakTopics: string[];
  };

  const rows = useMemo<Row[]>(() => {
    const out: Row[] = [];
    for (const stu of students) {
      for (const subId of stu.enrolledSubjectIds) {
        if (!subSet.has(subId)) continue;
        const sub = data.subjects.find((s) => s.id === subId);
        if (!sub) continue;
        const subAssessments = curAssessments.filter((a) => a.subjectId === subId);
        const totalAss = subAssessments.length;
        const stuAttempts = curAttempts.filter(
          (a) => a.studentId === stu.id && subAssessments.some((x) => x.id === a.assessmentId),
        );
        const completedAttempts = stuAttempts.filter((a) => a.score != null);
        let status: Row["status"] = "NOT_STARTED";
        if (stuAttempts.length === 0) status = "NOT_STARTED";
        else if (totalAss > 0 && completedAttempts.length >= totalAss) status = "COMPLETED";
        else status = "IN_PROGRESS";

        const scored = completedAttempts.map((a) => a.score as number);
        let avg: number | null = scored.length
          ? Math.round(scored.reduce((s, n) => s + n, 0) / scored.length)
          : null;
        const lastAt = stuAttempts.length
          ? stuAttempts.map((a) => a.completedAt).sort().slice(-1)[0]
          : null;

        // Override with topic/chapter scope when active
        if (topicScopeActive && topicScoreLookup) {
          const ts = topicScoreLookup.get(`${stu.id}::${subId}`);
          avg = ts ? ts.score : null;
        }

        const lp = data.learningProgress.find(
          (p) => p.studentId === stu.id && p.subjectId === subId && p.semesterId === currentSemesterId,
        );
        const practiceMinutes = lp?.practiceMinutes ?? 0;
        const practiceHours = Math.round((practiceMinutes / 60) * 10) / 10;

        const sortedScored = [...completedAttempts]
          .sort((a, b) => a.completedAt.localeCompare(b.completedAt))
          .map((a) => a.score as number);
        const scoreDelta =
          sortedScored.length >= 2 ? sortedScored[sortedScored.length - 1] - sortedScored[0] : null;

        const practiceIntensity = clamp01(practiceMinutes / 600);
        let effort: number | null;
        if (scoreDelta != null) {
          const deltaNorm = clamp01((scoreDelta + 30) / 60);
          effort = Math.round((0.65 * practiceIntensity + 0.35 * deltaNorm) * 100);
        } else if (practiceMinutes > 0) {
          effort = Math.round(practiceIntensity * 100);
        } else {
          effort = null;
        }

        out.push({
          key: `${stu.id}-${subId}`,
          student: stu,
          subjectId: subId,
          subjectCode: sub.code,
          subjectName: sub.name,
          sectionName: data.sections.find((s) => s.id === stu.sectionId)?.name ?? "—",
          status,
          lastAt,
          avgScore: avg,
          assessmentsTaken: stuAttempts.length,
          assessmentsTotal: totalAss,
          grade: avg != null ? scoreToGrade(avg) : null,
          pass: avg != null ? avg >= 40 : null,
          practiceMinutes,
          practiceHours,
          scoreDelta,
          effort,
          atRisk: lp != null && lp.completion < AT_RISK_COMPLETION_BELOW,
          weakTopics: lp?.weakTopics ?? [],
        });
      }
    }
    return out;
  }, [students, subSet, data.subjects, data.sections, data.learningProgress, currentSemesterId, curAssessments, curAttempts, topicScopeActive, topicScoreLookup]);

  const availableWeakTopics = useMemo(() => {
    const set = new Set<string>();
    for (const r of rows) {
      if (subjectFilter !== "all" && r.subjectId !== subjectFilter) continue;
      for (const t of r.weakTopics) set.add(t);
    }
    if (weakTopicFilter !== "all") set.add(weakTopicFilter);
    return [...set].sort();
  }, [rows, subjectFilter, weakTopicFilter]);

  const filtered = useMemo(() => {
    return rows.filter((r) => {
      if (subjectFilter !== "all" && r.subjectId !== subjectFilter) return false;
      if (sectionFilter !== "all" && r.student.sectionId !== sectionFilter) return false;
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (topicScopeActive && r.avgScore == null) return false;
      if (riskFilter === "at_risk" && !r.atRisk) return false;
      if (weakTopicFilter !== "all" && !r.weakTopics.includes(weakTopicFilter)) return false;
      if (performanceFilter === "weak" && !(r.avgScore != null && r.avgScore < WEAK_SCORE_BELOW)) return false;
      if (assessmentFilter !== "all") {
        const stuAtt = curAttempts.find(
          (a) => a.studentId === r.student.id && a.assessmentId === assessmentFilter,
        );
        if (!stuAtt) return false;
      }
      if (selectedGrades.length > 0) {
        if (!r.grade || !selectedGrades.includes(r.grade)) return false;
      }
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        if (
          !r.student.name.toLowerCase().includes(q) &&
          !r.student.email.toLowerCase().includes(q)
        ) return false;
      }
      return true;
    });
  }, [rows, subjectFilter, sectionFilter, statusFilter, riskFilter, weakTopicFilter, performanceFilter, assessmentFilter, selectedGrades, search, curAttempts, topicScopeActive]);

  const gradeCounts = useMemo(() => {
    const map = new Map<Grade, number>();
    for (const r of rows) if (r.grade) map.set(r.grade, (map.get(r.grade) ?? 0) + 1);
    return GRADE_ORDER.map((g) => ({ grade: g, count: map.get(g) ?? 0 })).filter((x) => x.count > 0);
  }, [rows]);

  const summary = useMemo(() => {
    const total = filtered.length;
    const completed = filtered.filter((r) => r.status === "COMPLETED").length;
    const inProgress = filtered.filter((r) => r.status === "IN_PROGRESS").length;
    const notStarted = filtered.filter((r) => r.status === "NOT_STARTED").length;
    const scored = filtered.filter((r) => r.avgScore != null);
    const avg = scored.length
      ? Math.round(scored.reduce((s, r) => s + (r.avgScore ?? 0), 0) / scored.length)
      : 0;
    const pass = filtered.filter((r) => r.pass === true).length;
    const fail = filtered.filter((r) => r.pass === false).length;
    return { total, completed, inProgress, notStarted, avg, pass, fail };
  }, [filtered]);

  type StudentRow = {
    key: string;
    student: Row["student"];
    sectionName: string;
    departmentName: string;
    subjectCount: number;
    assessmentsTaken: number;
    assessmentsTotal: number;
    avgScore: number | null;
    grade: Grade | null;
    lastAt: string | null;
    practiceHours: number;
    effort: number | null;
    scoreDelta: number | null;
    subjects: Row[];
  };

  const studentRows = useMemo<StudentRow[]>(() => {
    const groups = new Map<string, Row[]>();
    for (const r of filtered) {
      const arr = groups.get(r.student.id) ?? [];
      arr.push(r);
      groups.set(r.student.id, arr);
    }
    const out: StudentRow[] = [];
    for (const [sid, subs] of groups) {
      const scored = subs.map((s) => s.avgScore).filter((v): v is number => v != null);
      const avg = scored.length
        ? Math.round(scored.reduce((s, n) => s + n, 0) / scored.length)
        : null;
      const lastAt = subs
        .map((s) => s.lastAt)
        .filter((v): v is string => v != null)
        .sort()
        .slice(-1)[0] ?? null;
      const practiceHours = Math.round(subs.reduce((s, x) => s + x.practiceHours, 0) * 10) / 10;
      const effs = subs.map((s) => s.effort).filter((v): v is number => v != null);
      const effort = effs.length ? Math.round(effs.reduce((s, n) => s + n, 0) / effs.length) : null;
      const deltas = subs.map((s) => s.scoreDelta).filter((v): v is number => v != null);
      const scoreDelta = deltas.length
        ? Math.round(deltas.reduce((s, n) => s + n, 0) / deltas.length)
        : null;
      out.push({
        key: sid,
        student: subs[0].student,
        sectionName: subs[0].sectionName,
        departmentName: data.departments.find((d) => d.id === subs[0].student.departmentId)?.name ?? "—",
        subjectCount: subs.length,
        assessmentsTaken: subs.reduce((s, x) => s + x.assessmentsTaken, 0),
        assessmentsTotal: subs.reduce((s, x) => s + x.assessmentsTotal, 0),
        avgScore: avg,
        grade: avg != null ? scoreToGrade(avg) : null,
        lastAt,
        practiceHours,
        effort,
        scoreDelta,
        subjects: subs,
      });
    }
    return out;
  }, [filtered]);

  const sortedStudents = useMemo(() => {
    const arr = [...studentRows];
    const nn = (n: number | null, fallback: number) => (n == null ? fallback : n);
    arr.sort((a, b) => {
      switch (sortBy) {
        case "score_desc": return nn(b.avgScore, -1) - nn(a.avgScore, -1);
        case "score_asc": return nn(a.avgScore, 101) - nn(b.avgScore, 101);
        case "grade_asc": return (a.grade ? GRADE_RANK[a.grade] : 99) - (b.grade ? GRADE_RANK[b.grade] : 99);
        case "grade_desc": return (b.grade ? GRADE_RANK[b.grade] : -1) - (a.grade ? GRADE_RANK[a.grade] : -1);
        case "name_asc": return a.student.name.localeCompare(b.student.name);
        case "name_desc": return b.student.name.localeCompare(a.student.name);
        case "lastActive_desc": return (b.lastAt ?? "").localeCompare(a.lastAt ?? "");
        case "assessments_desc": return b.assessmentsTaken - a.assessmentsTaken;
        case "effort_desc": return nn(b.effort, -1) - nn(a.effort, -1);
        case "effort_asc": return nn(a.effort, 101) - nn(b.effort, 101);
        case "practice_desc": return b.practiceHours - a.practiceHours;
        case "dept_asc": {
          const d = a.departmentName.localeCompare(b.departmentName);
          return d !== 0 ? d : nn(b.avgScore, -1) - nn(a.avgScore, -1);
        }
        default: return 0;
      }
    });
    return arr;
  }, [studentRows, sortBy]);

  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const toggleExpand = (key: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });

  const toggleGrade = (g: Grade) =>
    setSelectedGrades((prev) => (prev.includes(g) ? prev.filter((x) => x !== g) : [...prev, g]));

  // Selection
  const filteredStudentIds = useMemo(
    () => sortedStudents.map((r) => r.student.id),
    [sortedStudents],
  );
  const visibleSelectedIds = useMemo(
    () => filteredStudentIds.filter((id) => selectedIds.has(id)),
    [filteredStudentIds, selectedIds],
  );
  const allVisibleSelected =
    filteredStudentIds.length > 0 && visibleSelectedIds.length === filteredStudentIds.length;
  const someVisibleSelected =
    visibleSelectedIds.length > 0 && !allVisibleSelected;

  const toggleStudent = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id); else next.add(id);
    onSelectedIdsChange(next);
  };
  const toggleAllVisible = () => {
    const next = new Set(selectedIds);
    if (allVisibleSelected) {
      for (const id of filteredStudentIds) next.delete(id);
    } else {
      for (const id of filteredStudentIds) next.add(id);
    }
    onSelectedIdsChange(next);
  };

  // Page-only: cohort creation + export
  const [cohortOpen, setCohortOpen] = useState(false);
  const semesterCode = data.semesters.find((s) => s.id === currentSemesterId)?.code ?? "current";
  const cohortStudentIds =
    visibleSelectedIds.length > 0 ? visibleSelectedIds : filteredStudentIds;

  const handleExport = () => {
    if (sortedStudents.length === 0) {
      toast("No records to export");
      return;
    }
    const subjLabel = subjectFilter === "all"
      ? "All" : data.subjects.find((s) => s.id === subjectFilter)?.name ?? subjectFilter;
    const sectLabel = sectionFilter === "all"
      ? "All" : data.sections.find((s) => s.id === sectionFilter)?.name ?? sectionFilter;
    const assLabel = assessmentFilter === "all"
      ? "All" : curAssessments.find((a) => a.id === assessmentFilter)?.title ?? assessmentFilter;
    exportStudentsXlsx(
      sortedStudents.map((r) => ({
        name: r.student.name,
        email: r.student.email,
        sectionName: r.sectionName,
        subjectCount: r.subjectCount,
        assessmentsTaken: r.assessmentsTaken,
        assessmentsTotal: r.assessmentsTotal,
        avgScore: r.avgScore,
        grade: r.grade,
        lastAt: r.lastAt,
        practiceHours: r.practiceHours,
        effort: r.effort,
        scoreDelta: r.scoreDelta,
        subjects: r.subjects.map((s) => ({
          subjectCode: s.subjectCode,
          subjectName: s.subjectName,
          assessmentsTaken: s.assessmentsTaken,
          assessmentsTotal: s.assessmentsTotal,
          avgScore: s.avgScore,
          grade: s.grade,
          lastAt: s.lastAt,
          practiceHours: s.practiceHours,
          effort: s.effort,
          scoreDelta: s.scoreDelta,
        })),
      })),
      summary,
      {
        semesterCode,
        subject: subjLabel,
        section: sectLabel,
        assessment: assLabel,
        status: statusFilter === "all" ? "All" : statusFilter,
        search: search.trim(),
        grades: selectedGrades,
        sort: sortBy,
      },
    );
    toast.success(`Exported ${sortedStudents.length} students`);
  };

  const scoreHeader =
    topicFilter !== "all" ? "Topic score"
    : chapterFilter !== "all" ? "Chapter avg"
    : "Score";

  const cohortStats = useMemo(() => {
    const effs = sortedStudents.map((r) => r.effort).filter((v): v is number => v != null);
    const avgEffort = effs.length ? Math.round(effs.reduce((a, b) => a + b, 0) / effs.length) : 0;
    const totalHours = Math.round(sortedStudents.reduce((a, r) => a + r.practiceHours, 0) * 10) / 10;
    const improving = sortedStudents.filter((r) => (r.scoreDelta ?? 0) > 0).length;
    const low = effs.filter((v) => v < 40).length;
    const med = effs.filter((v) => v >= 40 && v < 70).length;
    const high = effs.filter((v) => v >= 70).length;
    return { avgEffort, totalHours, improving, low, med, high, scored: effs.length };
  }, [sortedStudents]);

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="space-y-4 pt-6">
          {isDean && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed bg-muted/30 px-3 py-2.5">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Institute scope
                </span>
                <DeanScopeFilters scope={deanScope} setScope={setDeanScope} />
              </div>
              <div className="text-xs text-muted-foreground">
                <span className="font-medium text-foreground">{students.length}</span> student{students.length === 1 ? "" : "s"}
                {" · "}
                <span className="font-medium text-foreground">{subIdsScoped.length}</span> subject{subIdsScoped.length === 1 ? "" : "s"} in scope
              </div>
            </div>
          )}
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-64 flex-1">
              <label className="mb-2 block text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Search students
              </label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search by name or email..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>

            <Select value={subjectFilter} onValueChange={changeSubject}>
              <SelectTrigger className="w-48"><SelectValue placeholder="All subjects" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All subjects</SelectItem>
                {data.subjects.filter((s) => subSet.has(s.id)).map((s) => (
                  <SelectItem key={s.id} value={s.id}>{s.code}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            {subjectFilter !== "all" && availableChapters.length > 0 && (
              <Select value={chapterFilter} onValueChange={changeChapter}>
                <SelectTrigger className="w-48"><SelectValue placeholder="All chapters" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All chapters</SelectItem>
                  {availableChapters.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            {chapterFilter !== "all" && availableTopics.length > 0 && (
              <Select value={topicFilter} onValueChange={setTopicFilter}>
                <SelectTrigger className="w-48"><SelectValue placeholder="All topics" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All topics</SelectItem>
                  {availableTopics.map((t) => (
                    <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            <Select value={sectionFilter} onValueChange={setSectionFilter}>
              <SelectTrigger className="w-40"><SelectValue placeholder="All sections" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All sections</SelectItem>
                {availableSections.map((s) => (
                  <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            {subjectFilter !== "all" && availableAssessments.length > 0 && (
              <Select value={assessmentFilter} onValueChange={setAssessmentFilter}>
                <SelectTrigger className="w-56"><SelectValue placeholder="All assessments" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All assessments</SelectItem>
                  {availableAssessments.map((a) => (
                    <SelectItem key={a.id} value={a.id}>{a.title}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-40"><SelectValue placeholder="All statuses" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="NOT_STARTED">Not started</SelectItem>
                <SelectItem value="IN_PROGRESS">In progress</SelectItem>
                <SelectItem value="COMPLETED">Completed</SelectItem>
              </SelectContent>
            </Select>

            <Select value={riskFilter} onValueChange={(v) => setRiskFilter(v as "all" | "at_risk")}>
              <SelectTrigger className="w-44" aria-label="Risk filter"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All students</SelectItem>
                <SelectItem value="at_risk">At-risk only</SelectItem>
              </SelectContent>
            </Select>

            <Select value={performanceFilter} onValueChange={(v) => setPerformanceFilter(v as "all" | "weak")}>
              <SelectTrigger className="w-44" aria-label="Score filter"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All scores</SelectItem>
                <SelectItem value="weak">Weak (&lt;{WEAK_SCORE_BELOW}%)</SelectItem>
              </SelectContent>
            </Select>

            {availableWeakTopics.length > 0 && (
              <Select value={weakTopicFilter} onValueChange={setWeakTopicFilter}>
                <SelectTrigger className="w-48" aria-label="Weak topic filter"><SelectValue placeholder="All weak topics" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All weak topics</SelectItem>
                  {availableWeakTopics.map((t) => (
                    <SelectItem key={t} value={t}>Weak in: {t}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            <Select value={sortBy} onValueChange={(v) => setSortBy(v as SortKey)}>
              <SelectTrigger className="w-56"><SelectValue placeholder="Sort by" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="score_desc">Score: high → low</SelectItem>
                <SelectItem value="score_asc">Score: low → high</SelectItem>
                <SelectItem value="grade_asc">Grade: best → worst</SelectItem>
                <SelectItem value="grade_desc">Grade: worst → best</SelectItem>
                <SelectItem value="name_asc">Name: A → Z</SelectItem>
                <SelectItem value="name_desc">Name: Z → A</SelectItem>
                <SelectItem value="lastActive_desc">Last active: recent first</SelectItem>
                <SelectItem value="assessments_desc">Assessments taken: most first</SelectItem>
                <SelectItem value="effort_desc">Effort: high → low</SelectItem>
                <SelectItem value="effort_asc">Effort: low → high</SelectItem>
                <SelectItem value="practice_desc">Practice hours: most first</SelectItem>
                {isDean && <SelectItem value="dept_asc">Department: A → Z</SelectItem>}
              </SelectContent>
            </Select>
          </div>

          {gradeCounts.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 border-t pt-3">
              <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Grades
              </span>
              {gradeCounts.map(({ grade, count }) => {
                const active = selectedGrades.includes(grade);
                return (
                  <button
                    key={grade}
                    onClick={() => toggleGrade(grade)}
                    className={cn(
                      "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                      active
                        ? "border-accent-purple bg-accent-purple text-white"
                        : "border-border bg-card text-muted-foreground hover:border-accent-purple/40 hover:text-foreground",
                    )}
                  >
                    {grade} <span className="opacity-70">· {count}</span>
                  </button>
                );
              })}
              {selectedGrades.length > 0 && (
                <Button variant="ghost" size="sm" onClick={() => setSelectedGrades([])}>
                  Clear
                </Button>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {mode === "page" && !hideEffortCard && (
        <EffortKpiCard
          avgEffort={cohortStats.avgEffort}
          studentCount={sortedStudents.length}
          totalHours={cohortStats.totalHours}
          improving={cohortStats.improving}
          low={cohortStats.low}
          med={cohortStats.med}
          high={cohortStats.high}
          scored={cohortStats.scored}
          role={currentUser.role}
        />
      )}

      <SectionCard
        title={mode === "page" ? "Student records" : "Students"}
        action={
          mode === "page" ? (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="gap-2"
                onClick={() => setCohortOpen(true)}
                disabled={sortedStudents.length === 0}
              >
                <Users className="h-4 w-4" />
                {visibleSelectedIds.length > 0
                  ? `Create cohort (${visibleSelectedIds.length} selected)`
                  : `Create cohort from list (${filteredStudentIds.length})`}
              </Button>
              <Button variant="outline" size="sm" className="gap-2" onClick={handleExport}>
                <FileDown className="h-4 w-4" />
                Export
              </Button>
            </div>
          ) : (
            <div className="text-xs text-muted-foreground">
              <span className="font-medium text-foreground">{filteredStudentIds.length}</span> result{filteredStudentIds.length === 1 ? "" : "s"}
              {" · "}
              <span className="font-medium text-foreground">{selectedIds.size}</span> selected
            </div>
          )
        }
      >
        <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <SummaryTile label="Total" value={summary.total} />
          <SummaryTile label="Completed" value={summary.completed} tone="green" />
          <SummaryTile label="In progress" value={summary.inProgress} tone="yellow" />
          <SummaryTile label="Not started" value={summary.notStarted} tone="muted" />
          <SummaryTile label="Avg score" value={`${summary.avg}%`} />
          <SummaryTile label="Avg effort" value={cohortStats.avgEffort} tone={effortTone(cohortStats.avgEffort)} />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-muted/60">
              <tr className="border-b-2 border-border">
                <th className="w-8 px-2 py-3.5">
                  <Checkbox
                    checked={allVisibleSelected ? true : someVisibleSelected ? "indeterminate" : false}
                    onCheckedChange={toggleAllVisible}
                    aria-label="Select all visible students"
                  />
                </th>
                <th className="w-8 px-2 py-3.5"></th>
                <th className="px-2 py-3.5 text-left text-[11px] font-semibold uppercase tracking-wider text-foreground">Name</th>
                {isDean && <th className="px-2 py-3.5 text-left text-[11px] font-semibold uppercase tracking-wider text-foreground">Department</th>}
                <th className="px-2 py-3.5 text-left text-[11px] font-semibold uppercase tracking-wider text-foreground">Section</th>
                <th className="px-2 py-3.5 text-left text-[11px] font-semibold uppercase tracking-wider text-foreground">Subjects</th>
                <th className="px-2 py-3.5 text-right text-[11px] font-semibold uppercase tracking-wider text-foreground">Assessments</th>
                <th className="px-2 py-3.5 text-left text-[11px] font-semibold uppercase tracking-wider text-foreground">Last active</th>
                <th className="px-2 py-3.5 text-right text-[11px] font-semibold uppercase tracking-wider text-foreground" title="Cumulative practice time this semester">Practice</th>
                <th className="px-2 py-3.5 text-right text-[11px] font-semibold uppercase tracking-wider text-foreground" title="Practice intensity × assessment-score improvement">Effort</th>
                <th className="px-2 py-3.5 text-right text-[11px] font-semibold uppercase tracking-wider text-foreground">{scoreHeader}</th>
                <th className="px-2 py-3.5 text-left text-[11px] font-semibold uppercase tracking-wider text-foreground">Grade</th>
              </tr>
            </thead>
            <tbody>
              {sortedStudents.map((r) => {
                const isOpen = expanded.has(r.key);
                return (
                  <Fragment key={r.key}>
                    <tr
                      onClick={() => toggleExpand(r.key)}
                      className="cursor-pointer border-b transition-colors hover:bg-muted/50"
                    >
                      <td className="px-2 py-3" onClick={(e) => e.stopPropagation()}>
                        <Checkbox
                          checked={selectedIds.has(r.student.id)}
                          onCheckedChange={() => toggleStudent(r.student.id)}
                          aria-label={`Select ${r.student.name}`}
                        />
                      </td>
                      <td className="px-2 py-3">
                        <ChevronRight
                          className={cn(
                            "h-4 w-4 text-muted-foreground transition-transform",
                            isOpen && "rotate-90",
                          )}
                        />
                      </td>
                      <td className="px-2 py-3 text-sm">
                        <div className="font-medium">{r.student.name}</div>
                        <div className="text-xs text-muted-foreground">{r.student.email}</div>
                      </td>
                      {isDean && <td className="px-2 py-3 text-sm">{r.departmentName}</td>}
                      <td className="px-2 py-3 text-sm">{r.sectionName}</td>
                      <td className="px-2 py-3 text-sm">
                        {r.subjectCount} {r.subjectCount === 1 ? "subject" : "subjects"}
                      </td>
                      <td className="px-2 py-3 text-right text-sm font-medium tabular-nums">
                        {r.assessmentsTaken} / {r.assessmentsTotal}
                      </td>
                      <td className="px-2 py-3 text-xs text-muted-foreground">
                        {r.lastAt ? new Date(r.lastAt).toLocaleDateString() : "—"}
                      </td>
                      <td className="px-2 py-3 text-right text-sm font-medium tabular-nums">
                        {r.practiceHours > 0 ? `${r.practiceHours}h` : "—"}
                      </td>
                      <td className="px-2 py-3 text-right">
                        <EffortBadge value={r.effort} />
                      </td>
                      <td className="px-2 py-3 text-right">
                        <span className="text-lg font-bold tabular-nums text-foreground">
                          {r.avgScore != null ? `${r.avgScore}%` : "—"}
                        </span>
                      </td>
                      <td className="px-2 py-3">
                        <GradePill grade={r.grade} />
                      </td>
                    </tr>
                    {isOpen && (
                      <tr key={`${r.key}-sub`} className="border-b bg-muted/20">
                        <td colSpan={isDean ? 12 : 11} className="px-6 py-3">
                          <table className="w-full">
                            <thead>
                              <tr className="border-b border-border/60">
                                <th className="px-2 py-2 text-left text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Subject</th>
                                <th className="px-2 py-2 text-right text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Assessments</th>
                                <th className="px-2 py-2 text-left text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Last active</th>
                                <th className="px-2 py-2 text-right text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Practice</th>
                                <th className="px-2 py-2 text-right text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Effort</th>
                                <th className="px-2 py-2 text-right text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{scoreHeader}</th>
                                <th className="px-2 py-2 text-left text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Grade</th>
                              </tr>
                            </thead>
                            <tbody>
                              {r.subjects.map((s) => (
                                <tr key={s.key} className="border-b border-border/40 last:border-0">
                                  <td className="px-2 py-2">
                                    <div className="text-sm font-medium">{s.subjectName}</div>
                                    <div className="font-mono text-xs text-muted-foreground">{s.subjectCode}</div>
                                  </td>
                                  <td className="px-2 py-2 text-right text-sm font-medium tabular-nums">
                                    {s.assessmentsTaken} / {s.assessmentsTotal}
                                  </td>
                                  <td className="px-2 py-2 text-xs text-muted-foreground">
                                    {s.lastAt ? new Date(s.lastAt).toLocaleDateString() : "—"}
                                  </td>
                                  <td className="px-2 py-2 text-right text-sm tabular-nums">
                                    {s.practiceHours > 0 ? `${s.practiceHours}h` : "—"}
                                    {s.scoreDelta != null && (
                                      <div className="text-[10px] text-muted-foreground">
                                        Δ {s.scoreDelta > 0 ? "+" : ""}{s.scoreDelta}
                                      </div>
                                    )}
                                  </td>
                                  <td className="px-2 py-2 text-right">
                                    <EffortBadge value={s.effort} size="sm" />
                                  </td>
                                  <td className="px-2 py-2 text-right">
                                    <span className="text-base font-bold tabular-nums text-foreground">
                                      {s.avgScore != null ? `${s.avgScore}%` : "—"}
                                    </span>
                                  </td>
                                  <td className="px-2 py-2">
                                    <GradePill grade={s.grade} size="sm" />
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
          {sortedStudents.length === 0 && (
            <div className="py-12 text-center text-muted-foreground">
              <Clock className="mx-auto mb-2 h-8 w-8 opacity-50" />
              <p className="text-sm">No records match the current filters.</p>
            </div>
          )}
        </div>
      </SectionCard>

      {mode === "page" && (
        <CreateCohortDialog
          open={cohortOpen}
          onOpenChange={setCohortOpen}
          initialStudentIds={cohortStudentIds}
          lockSelection
        />
      )}
    </div>
  );
}

function SummaryTile({
  label, value, tone,
}: { label: string; value: string | number; tone?: "green" | "yellow" | "muted" | "coral" }) {
  return (
    <div
      className={cn(
        "rounded-lg border bg-card px-3 py-3",
        tone === "green" && "border-accent-green/30 bg-accent-green-soft",
        tone === "yellow" && "border-accent-yellow/30 bg-accent-yellow-soft",
        tone === "coral" && "border-accent-coral/30 bg-accent-coral-soft",
      )}
    >
      <div
        className={cn(
          "text-xl font-bold",
          tone === "green" && "text-accent-green",
          tone === "yellow" && "text-accent-yellow",
          tone === "coral" && "text-accent-coral",
          tone === "muted" && "text-muted-foreground",
        )}
      >
        {value}
      </div>
      <div className="mt-0.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </div>
    </div>
  );
}

function EffortBadge({ value, size = "md" }: { value: number | null; size?: "sm" | "md" }) {
  const tone = effortTone(value);
  return (
    <span
      title="Practice intensity × score improvement"
      className={cn(
        "inline-flex items-center justify-center rounded-md border font-semibold tabular-nums",
        size === "sm" ? "min-w-9 px-2 py-0.5 text-xs" : "min-w-11 px-2.5 py-1 text-sm",
        tone === "green" && "border-accent-green/30 bg-accent-green-soft text-accent-green",
        tone === "yellow" && "border-accent-yellow/30 bg-accent-yellow-soft text-accent-yellow",
        tone === "coral" && "border-accent-coral/30 bg-accent-coral-soft text-accent-coral",
        tone === "muted" && "border-border bg-muted text-muted-foreground",
      )}
    >
      {value == null ? "—" : value}
    </span>
  );
}

function EffortRing({ value, tone }: { value: number; tone: "green" | "yellow" | "coral" | "muted" }) {
  const size = 112;
  const stroke = 10;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, value)) / 100;
  const strokeColor =
    tone === "green" ? "hsl(var(--accent-green))"
    : tone === "yellow" ? "hsl(var(--accent-yellow))"
    : tone === "coral" ? "hsl(var(--accent-coral))"
    : "hsl(var(--muted-foreground))";
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="hsl(var(--muted))" strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none"
          stroke={strokeColor} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - pct)}
          style={{ transition: "stroke-dashoffset 600ms ease" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={cn(
          "text-3xl font-bold tabular-nums leading-none",
          tone === "green" && "text-accent-green",
          tone === "yellow" && "text-accent-yellow",
          tone === "coral" && "text-accent-coral",
          tone === "muted" && "text-muted-foreground",
        )}>{value}</span>
        <span className="mt-0.5 text-[10px] uppercase tracking-wide text-muted-foreground">of 100</span>
      </div>
    </div>
  );
}

function FactorBar({
  label, weight, percent, caption, tone,
}: { label: string; weight: string; percent: number; caption: string; tone: "green" | "yellow" | "coral" }) {
  const pct = Math.max(0, Math.min(100, Math.round(percent)));
  const fill =
    tone === "green" ? "bg-accent-green"
    : tone === "yellow" ? "bg-accent-yellow"
    : "bg-accent-coral";
  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium">{label}</span>
          <span className="rounded-md border bg-muted px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-muted-foreground">
            {weight}
          </span>
        </div>
        <span className="text-sm font-semibold tabular-nums">{pct}%</span>
      </div>
      <div
        className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-muted"
        role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={label}
      >
        <div className={cn("h-full rounded-full transition-all", fill)} style={{ width: `${pct}%` }} />
      </div>
      <div className="mt-1 text-xs text-muted-foreground">{caption}</div>
    </div>
  );
}

function EffortKpiCard({
  avgEffort, studentCount, totalHours, improving, low, med, high, scored, role,
}: {
  avgEffort: number; studentCount: number; totalHours: number; improving: number;
  low: number; med: number; high: number; scored: number;
  role?: "faculty" | "hod" | "dean";
}) {
  const isFaculty = role === "faculty";
  const tone = effortTone(avgEffort);
  const toneLabel =
    tone === "green" ? "Strong"
    : tone === "yellow" ? "Building"
    : tone === "coral" ? "Needs lift"
    : "No data";
  // Average practice intensity across the cohort: total practice hours / (students × 10h cap)
  const practicePct = studentCount > 0 ? Math.min(100, (totalHours / (studentCount * 10)) * 100) : 0;
  const improvingPct = studentCount > 0 ? (improving / studentCount) * 100 : 0;
  const totalBand = Math.max(1, low + med + high);
  const seg = (n: number) => (n === 0 ? 0 : Math.max(6, (n / totalBand) * 100));
  const segs = { l: seg(low), m: seg(med), h: seg(high) };
  const segSum = segs.l + segs.m + segs.h || 1;
  const norm = { l: (segs.l / segSum) * 100, m: (segs.m / segSum) * 100, h: (segs.h / segSum) * 100 };

  const headerLabel = isFaculty ? "My students' improvement-effort" : "Cohort improvement-effort";
  const subLine = isFaculty
    ? `Across ${studentCount} of your students · your subjects only`
    : `Across ${studentCount} student${studentCount === 1 ? "" : "s"} in current filter`;
  const practiceCaption = isFaculty
    ? `${totalHours.toLocaleString()}h logged in your subjects`
    : `${totalHours.toLocaleString()}h across ${studentCount} students`;
  const improvementCaption = isFaculty
    ? `${improving} of ${studentCount} students improving in your subjects`
    : `${improving} of ${studentCount} students improving`;
  const tooltip = isFaculty
    ? "Scoped to subjects you teach. Effort = 0.65 × practice intensity + 0.35 × score improvement. Bands: <40 Needs lift · 40–69 Building · ≥70 Strong. Use this to spot students putting in practice time vs. those who need a nudge."
    : "Effort = 0.65 × practice intensity + 0.35 × score improvement. Bands: <40 Needs lift · 40–69 Building · ≥70 Strong.";

  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-muted-foreground">
            {isFaculty && <GraduationCap className="h-3.5 w-3.5" />}
            {headerLabel}
          </div>
          <span
            title={tooltip}
            className="cursor-help rounded-md border px-2 py-0.5 text-[10px] uppercase tracking-wide text-muted-foreground"
          >
            How it works
          </span>
        </div>

        <div className="mt-4 grid gap-6 md:grid-cols-[auto_1fr_1fr] md:items-center">
          {/* Headline */}
          <div className="flex items-center gap-4">
            <EffortRing value={avgEffort} tone={tone} />
            <div>
              <div className={cn(
                "text-sm font-semibold",
                tone === "green" && "text-accent-green",
                tone === "yellow" && "text-accent-yellow",
                tone === "coral" && "text-accent-coral",
                tone === "muted" && "text-muted-foreground",
              )}>{toneLabel}</div>
              <div className="mt-0.5 text-xs text-muted-foreground">{subLine}</div>
            </div>
          </div>

          {/* Factors */}
          <div className="flex flex-col gap-4 md:border-l md:pl-6">
            <FactorBar
              label="Practice intensity"
              weight="× 0.65"
              percent={practicePct}
              caption={practiceCaption}
              tone="coral"
            />
            <FactorBar
              label="Score improvement"
              weight="× 0.35"
              percent={improvingPct}
              caption={improvementCaption}
              tone="green"
            />
          </div>

          {/* Distribution */}
          <div className="md:border-l md:pl-6">
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-medium">Effort distribution</span>
              <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
                {scored} scored
              </span>
            </div>
            <div className="mt-2 flex h-7 w-full overflow-hidden rounded-md border bg-muted">
              <div
                className="flex items-center justify-center bg-accent-coral text-[11px] font-semibold text-white tabular-nums transition-all"
                style={{ width: `${norm.l}%` }}
                title={`Low (<40): ${low}`}
              >{low > 0 && norm.l > 10 ? low : ""}</div>
              <div
                className="flex items-center justify-center bg-accent-yellow text-[11px] font-semibold text-white tabular-nums transition-all"
                style={{ width: `${norm.m}%` }}
                title={`Med (40–69): ${med}`}
              >{med > 0 && norm.m > 10 ? med : ""}</div>
              <div
                className="flex items-center justify-center bg-accent-green text-[11px] font-semibold text-white tabular-nums transition-all"
                style={{ width: `${norm.h}%` }}
                title={`High (≥70): ${high}`}
              >{high > 0 && norm.h > 10 ? high : ""}</div>
            </div>
            <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground tabular-nums">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-accent-coral" />Low &lt;40 · {low}
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-accent-yellow" />Med 40–69 · {med}
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-accent-green" />High ≥70 · {high}
              </span>
            </div>
          </div>
        </div>

        <div className="mt-5 border-t pt-3 text-[11px] text-muted-foreground">
          Effort = <span className="font-medium text-foreground">0.65 × practice intensity</span> +{" "}
          <span className="font-medium text-foreground">0.35 × assessment-score improvement</span>
          {" "}· 0–100 scale, cohort-relative.
        </div>
      </CardContent>
    </Card>
  );
}

export function useStudentSelection(initial?: Iterable<string>) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set(initial ?? []));
  return { selectedIds, setSelectedIds };
}
