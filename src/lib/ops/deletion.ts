/**
 * One source of truth for "what happens if I delete this?" in the ops portal.
 *
 * Every destructive action in Operations Admin runs through `describeDeletion`
 * so the confirmation dialog can show the same three lists everywhere:
 *   - blocking  → people/data would be lost; deletion is refused
 *   - cascading → content that lives inside the record and goes with it
 *   - detaching → references that simply get cleared
 */
import { schoolDeanIds, type StoreData } from "@/data/mockStore";

export type DeletableKind =
  | "campus"
  | "school"
  | "department"
  | "program"
  | "subject"
  | "batch"
  | "student"
  | "faculty"
  | "chapter"
  | "topic"
  | "material"
  | "semester";

export interface DeletionReport {
  /** Human label for the record type, e.g. "Department". */
  entity: string;
  /** Record name shown in the dialog title. */
  name: string;
  blocking: string[];
  cascading: string[];
  detaching: string[];
  blocked: boolean;
}

const ENTITY_LABEL: Record<DeletableKind, string> = {
  campus: "Campus",
  school: "Institute",
  department: "Department",
  program: "Program",
  subject: "Subject",
  batch: "Batch",
  student: "Student",
  faculty: "Staff member",
  chapter: "Chapter",
  topic: "Topic",
  material: "Material",
  semester: "Calendar term",
};

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** "3 subjects — Algorithms, DBMS and 1 more" */
function line(count: number, one: string, names: string[], many?: string) {
  if (count === 0) return null;
  const shown = names.slice(0, 3).filter(Boolean);
  const rest = count - shown.length;
  const tail = shown.length
    ? ` — ${shown.join(", ")}${rest > 0 ? ` and ${rest} more` : ""}`
    : "";
  return `${plural(count, one, many)}${tail}`;
}

const keep = (xs: (string | null)[]) => xs.filter((x): x is string => Boolean(x));

export function describeDeletion(d: StoreData, kind: DeletableKind, id: string): DeletionReport {
  const entity = ENTITY_LABEL[kind];
  const base = { entity, name: id, blocking: [] as string[], cascading: [] as string[], detaching: [] as string[] };

  switch (kind) {
    case "campus": {
      const campus = d.campuses.find((c) => c.id === id);
      const schools = d.schools.filter((s) => s.campusId === id);
      return finish({
        ...base,
        name: campus ? `${campus.name} (${campus.code})` : id,
        // A campus can only go once nothing is parked on it.
        blocking: keep([line(schools.length, "institute", schools.map((s) => s.name))]),
      });
    }

    case "school": {
      const school = d.schools.find((s) => s.id === id);
      const depts = d.departments.filter((x) => x.schoolId === id);
      const deptIds = new Set(depts.map((x) => x.id));
      const programs = d.programs.filter((p) => deptIds.has(p.departmentId));
      const batches = d.batches.filter((b) => deptIds.has(b.departmentId));
      const staff = d.users.filter((u) => (u.assignments.schoolIds ?? []).includes(id));
      return finish({
        ...base,
        name: school?.name ?? id,
        blocking: keep([
          line(depts.length, "department", depts.map((x) => x.name)),
          line(programs.length, "program", programs.map((p) => p.name)),
          line(batches.length, "batch", batches.map((b) => b.name), "batches"),
        ]),
        detaching: keep([
          line(staff.length, "staff member", staff.map((u) => u.name)),
          school && schoolDeanIds(school).length
            ? `${schoolDeanIds(school).length} dean assignment${schoolDeanIds(school).length > 1 ? "s" : ""}`
            : null,
        ]),
      });
    }

    case "department": {
      const dept = d.departments.find((x) => x.id === id);
      const students = d.students.filter((s) => s.departmentId === id);
      const batches = d.batches.filter((b) => b.departmentId === id);
      const subjects = d.subjects.filter((s) => s.departmentId === id);
      const programs = d.programs.filter((p) => p.departmentId === id);
      const staff = d.users.filter((u) => (u.assignments.departmentIds ?? []).includes(id));
      return finish({
        ...base,
        name: dept?.name ?? id,
        blocking: keep([
          line(students.length, "student", students.map((s) => s.name)),
          line(batches.length, "batch", batches.map((b) => b.name), "batches"),
          // Subjects and programs are owned by the department: they cannot be
          // left pointing at something that no longer exists.
          line(subjects.length, "subject", subjects.map((s) => s.name)),
          line(programs.length, "program", programs.map((p) => p.name)),
        ]),
        detaching: keep([
          line(staff.length, "staff member", staff.map((u) => u.name)),
          dept?.hodId ? "the HoD assignment" : null,
        ]),
      });
    }

    case "program": {
      const program = d.programs.find((p) => p.id === id);
      const batches = d.batches.filter((b) => b.programId === id);
      const students = d.students.filter((s) => s.programId === id);
      return finish({
        ...base,
        name: program?.name ?? id,
        blocking: keep([
          line(batches.length, "assigned batch", batches.map((b) => b.name), "assigned batches"),
          line(students.length, "assigned student", students.map((s) => s.name), "assigned students"),
        ]),
      });
    }

    case "subject": {
      const subject = d.subjects.find((s) => s.id === id);
      const students = d.students.filter((s) => s.enrolledSubjectIds.includes(id));
      const assessments = d.opsAssessments.filter((a) => a.subjectId === id);
      const chapters = d.chapters.filter((c) => c.subjectId === id);
      const chapterIds = new Set(chapters.map((c) => c.id));
      const topics = d.topics.filter((t) => chapterIds.has(t.chapterId));
      const materials = d.contentMaterials.filter((m) => m.subjectId === id);
      const batches = d.batches.filter((b) => b.subjectIds.includes(id));
      const teachers = subject?.facultyIds ?? [];
      return finish({
        ...base,
        name: subject?.name ?? id,
        blocking: keep([
          line(students.length, "enrolled student", students.map((s) => s.name)),
          line(assessments.length, "assessment", assessments.map((a) => a.title)),
        ]),
        cascading: keep([
          line(chapters.length, "chapter", chapters.map((c) => c.name)),
          line(topics.length, "topic", topics.map((t) => t.name)),
          line(materials.length, "material", materials.map((m) => m.title)),
        ]),
        detaching: keep([
          line(batches.length, "batch", batches.map((b) => b.name), "batches"),
          line(teachers.length, "teacher", teachers.map((f) => d.users.find((u) => u.id === f)?.name ?? "")),
        ]),
      });
    }

    case "batch": {
      const batch = d.batches.find((b) => b.id === id);
      const students = (batch?.studentIds ?? [])
        .map((sid) => d.students.find((s) => s.id === sid))
        .filter((s): s is NonNullable<typeof s> => Boolean(s));
      const schedules = d.assessmentSchedules.filter((s) => s.batchId === id);
      const teaching = d.subjectBatchTeaching.filter((t) => t.batchId === id);
      return finish({
        ...base,
        name: batch?.name ?? id,
        blocking: keep([line(students.length, "student", students.map((s) => s.name))]),
        cascading: keep([line(schedules.length, "scheduled assessment", [])]),
        detaching: keep([line(teaching.length, "subject teaching assignment", [])]),
      });
    }

    case "student": {
      const student = d.students.find((s) => s.id === id);
      const batches = d.batches.filter((b) => b.studentIds.includes(id));
      return finish({
        ...base,
        name: student?.name ?? id,
        detaching: keep([
          line(batches.length, "batch membership", batches.map((b) => b.name)),
          line(student?.enrolledSubjectIds.length ?? 0, "subject enrolment", []),
        ]),
      });
    }

    case "faculty": {
      const user = d.users.find((u) => u.id === id);
      const asHod = d.departments.filter((x) => x.hodId === id);
      const asDean = d.schools.filter((s) => schoolDeanIds(s).includes(id));
      const subjects = d.subjects.filter((s) => s.facultyIds.includes(id));
      const batchTeaching = d.subjectBatchTeaching.filter((t) => t.facultyIds.includes(id));
      return finish({
        ...base,
        name: user?.name ?? id,
        blocking: keep([
          line(asHod.length, "department they head", asHod.map((x) => x.name), "departments they head"),
          line(asDean.length, "institute they lead as dean", asDean.map((s) => s.name), "institutes they lead as dean"),
        ]),
        detaching: keep([
          line(subjects.length, "subject teaching team", subjects.map((s) => s.name)),
          line(batchTeaching.length, "batch teaching assignment", []),
          line((user?.assignments.departmentIds ?? []).length, "department link", []),
          line((user?.assignments.schoolIds ?? []).length, "institute link", []),
        ]),
      });
    }

    case "chapter": {
      const chapter = d.chapters.find((c) => c.id === id);
      const topics = d.topics.filter((t) => t.chapterId === id);
      const topicIds = new Set(topics.map((t) => t.id));
      const materials = d.contentMaterials.filter((m) => m.chapterId === id || (m.topicId && topicIds.has(m.topicId)));
      return finish({
        ...base,
        name: chapter?.name ?? id,
        cascading: keep([
          line(topics.length, "topic", topics.map((t) => t.name)),
          line(materials.length, "material", materials.map((m) => m.title)),
        ]),
      });
    }

    case "topic": {
      const topic = d.topics.find((t) => t.id === id);
      const materials = d.contentMaterials.filter((m) => m.topicId === id);
      return finish({
        ...base,
        name: topic?.name ?? id,
        cascading: keep([line(materials.length, "material", materials.map((m) => m.title))]),
      });
    }

    case "material": {
      const material = d.contentMaterials.find((m) => m.id === id);
      return finish({ ...base, name: material?.title ?? id });
    }

    case "semester": {
      const term = d.semesters.find((s) => s.id === id);
      return finish({
        ...base,
        name: term?.label ?? id,
        detaching: keep([term?.isCurrent ? "this is the current term — pick another one afterwards" : null]),
      });
    }

    default:
      return finish(base);
  }
}

function finish(r: Omit<DeletionReport, "blocked">): DeletionReport {
  return { ...r, blocked: r.blocking.length > 0 };
}

/** Short "3 subjects, 2 batches" style detail for the audit log. */
export function deletionAuditDetail(r: DeletionReport) {
  const parts = [...r.cascading, ...r.detaching];
  return parts.length ? `${r.name} (${parts.join("; ")})` : r.name;
}
