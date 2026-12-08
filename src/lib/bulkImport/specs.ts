import {
  batchKindLabel, schoolDeanIds, batchTermIds, termLabel, campusOfDepartment, campusOfSchool,
  type StoreData,
} from "@/data/mockStore";
import type { EntityKind, EntitySpec, FieldSpec } from "./engine";

const join = (parts: (string | undefined)[]) => parts.filter(Boolean).join("; ");

/** Institute a department belongs to — used for the identification columns. */
const schoolOfDept = (d: StoreData, departmentId: string | undefined) =>
  d.schools.find((s) => s.id === d.departments.find((x) => x.id === departmentId)?.schoolId)?.name ?? "";

/**
 * Identification-only columns repeated on every sheet so an upload can be
 * checked against the partner and campus it is meant for.
 */
const IDENTITY_FIELDS: FieldSpec[] = [
  { key: "partnerName", label: "Partner university", aliases: ["partner", "partner university", "university", "institution"] },
  { key: "partnerCode", label: "Partner code", aliases: ["partner code", "university code", "institution code"] },
  { key: "campusName", label: "Campus", aliases: ["campus", "campus name"] },
  { key: "campusCode", label: "Campus code", aliases: ["campus code"] },
];

const identityValues = (d: StoreData, campusName: string, campusCode: string) => {
  const partner = d.institutions[0];
  return [partner?.name ?? "", partner?.code ?? "", campusName, campusCode];
};

const identityExample = ["KLU University", "KLU", "Main Campus", "KLU-MAIN"];

export const CAMPUS_SPEC: EntitySpec = {
  kind: "campuses",
  label: "Campus",
  sheet: "Campuses",
  description: "Campuses of the partner university. Every institute belongs to one campus.",
  identity: ["name"],
  fields: [
    { key: "name", label: "Campus name", required: true, aliases: ["campus", "campus name"] },
    { key: "code", label: "Campus code", aliases: ["code", "campus code"] },
    { key: "city", label: "City", aliases: ["city", "location", "town"] },
    { key: "contactEmail", label: "Contact email", aliases: ["email", "contact", "contact email"] },
    { key: "partnerName", label: "Partner university", aliases: ["partner", "partner university", "university", "institution"] },
    { key: "partnerCode", label: "Partner code", aliases: ["partner code", "university code"] },
  ],
  example: [["Main Campus", "KLU-MAIN", "Vijayawada", "campus@partner.edu", "KLU University", "KLU"]],
  toRows: (d) =>
    d.campuses.map((c) => [
      c.name,
      c.code,
      c.city ?? "",
      c.contactEmail ?? "",
      d.institutions.find((i) => i.id === c.institutionId)?.name ?? "",
      d.institutions.find((i) => i.id === c.institutionId)?.code ?? "",
    ]),
};

export const TERM_SPEC: EntitySpec = {
  kind: "terms",
  label: "Academic term",
  sheet: "Terms",
  description:
    "One row per term per campus or institute. Leave Institute blank for the campus schedule; fill it only for an institute override.",
  identity: ["label", "campusName", "school"],
  fields: [
    { key: "label", label: "Term label", required: true, aliases: ["term", "term label", "semester", "name"] },
    { key: "code", label: "Term code", aliases: ["code", "term code"] },
    { key: "campusName", label: "Campus", required: true, aliases: ["campus", "campus name"], ref: "campuses", refCreatable: false },
    { key: "campusCode", label: "Campus code", aliases: ["campus code"] },
    { key: "school", label: "Institute override (optional)", aliases: ["school", "institute", "college"], ref: "schools", refCreatable: false },
    { key: "startDate", label: "Start date (YYYY-MM-DD)", aliases: ["start", "start date", "from"] },
    { key: "endDate", label: "End date (YYYY-MM-DD)", aliases: ["end", "end date", "to"] },
    { key: "active", label: "Active on this campus (Yes/No)", aliases: ["active", "current", "is current"] },
    ...IDENTITY_FIELDS.slice(0, 2),
  ],
  example: [["Semester 5", "SEM5", "Main Campus", "KLU-MAIN", "School of Engineering", "2026-07-01", "2026-12-15", "Yes", "KLU University", "KLU"]],
  toRows: (d) =>
    (d.campusTerms ?? []).map((t) => {
      const campus = d.campuses.find((c) => c.id === t.campusId);
      const term = d.semesters.find((s) => s.id === t.semesterId);
      return [
        term?.label ?? "",
        term?.code ?? "",
        campus?.name ?? "",
        campus?.code ?? "",
        "",
        t.startDate,
        t.endDate,
        t.isCurrent ? "Yes" : "No",
        d.institutions[0]?.name ?? "",
        d.institutions[0]?.code ?? "",
      ];
    }).concat((d.instituteTerms ?? []).map((t) => {
      const school = d.schools.find((s) => s.id === t.schoolId);
      const campus = d.campuses.find((c) => c.id === school?.campusId);
      const term = d.semesters.find((s) => s.id === t.semesterId);
      return [term?.label ?? "", term?.code ?? "", campus?.name ?? "", campus?.code ?? "", school?.name ?? "", t.startDate, t.endDate, t.isCurrent ? "Yes" : "No", d.institutions[0]?.name ?? "", d.institutions[0]?.code ?? ""];
    })),
};

export const SCHOOL_SPEC: EntitySpec = {
  kind: "schools",
  label: "Institute",
  sheet: "Institutes",
  description: "Institutes / schools that departments belong to.",
  identity: ["name"],
  fields: [
    { key: "name", label: "Institute name", required: true, aliases: ["institute", "school", "college", "institute name"] },
    { key: "code", label: "Institute code", aliases: ["code", "short code", "institute code"] },
    { key: "campus", label: "Campus", aliases: ["campus", "campus name", "campus code"], ref: "campuses", refCreatable: false },
    { key: "description", label: "Description", aliases: ["description", "about"] },
    { key: "dean", label: "Dean email", aliases: ["dean", "dean email", "deans", "head"], ref: "faculty", refCreatable: false },
    ...IDENTITY_FIELDS.slice(0, 2),
  ],
  example: [["School of Engineering", "SOE", "Main Campus", "Engineering and technology programs", "neha@univ.edu", "KLU University", "KLU"]],
  toRows: (d) =>
    d.schools.map((s) => [
      s.name,
      s.code ?? "",
      campusOfSchool(d, s.id)?.name ?? "",
      s.description ?? "",
      // An institute can have several deans; the first one is the primary.
      join(schoolDeanIds(s).map((id) => d.users.find((u) => u.id === id)?.email)),
      d.institutions[0]?.name ?? "",
      d.institutions[0]?.code ?? "",
    ]),
};


export const DEPARTMENT_SPEC: EntitySpec = {
  kind: "departments",
  label: "Department",
  sheet: "Departments",
  description:
    "Academic departments/branches inside an institute. Naming an HoD email here is what makes that person head of the department.",
  identity: ["name"],
  fields: [
    { key: "name", label: "Department name", required: true, aliases: ["department", "dept", "branch", "department name"] },
    { key: "school", label: "Institute / school", aliases: ["school", "institute", "faculty of", "college"], ref: "schools", refCreatable: true },
    { key: "hod", label: "HoD email", aliases: ["hod", "hod email", "head", "head of department"], ref: "faculty", refCreatable: false },
    ...IDENTITY_FIELDS,
  ],
  example: [
    ["Computer Science", "School of Engineering", "neha@univ.edu", ...identityExample],
    ["Electronics & Communication", "School of Engineering", "", ...identityExample],
  ],
  toRows: (d) =>
    d.departments.map((dep) => {
      const campus = campusOfSchool(d, dep.schoolId);
      return [
        dep.name,
        d.schools.find((s) => s.id === dep.schoolId)?.name ?? "",
        d.users.find((u) => u.id === dep.hodId)?.email ?? "",
        ...identityValues(d, campus?.name ?? "", campus?.code ?? ""),
      ];
    }),
};

export const PROGRAM_SPEC: EntitySpec = {
  kind: "programs",
  label: "Program",
  sheet: "Programs",
  description: "Degree programs linked directly to an institute and owned by one of its departments.",
  identity: ["code"],
  fields: [
    { key: "name", label: "Program name", required: true, aliases: ["program", "programme", "degree name"] },
    { key: "code", label: "Program code", required: true, aliases: ["code", "program code"] },
    { key: "department", label: "Department", required: true, aliases: ["department", "dept", "branch"], ref: "departments", refCreatable: true },
    { key: "school", label: "Institute / school", aliases: ["school", "institute", "college"], ref: "schools", refCreatable: false },
    { key: "degreeType", label: "Degree type", aliases: ["degree", "level", "type"], oneOf: ["UG", "PG", "Diploma", "PhD"] },
    { key: "durationYears", label: "Duration (years)", aliases: ["duration", "years"], numeric: true },
    { key: "totalCredits", label: "Total credits", aliases: ["credits", "total credits"], numeric: true },
    ...IDENTITY_FIELDS,
  ],
  example: [["B.Tech Computer Science", "BTCSE", "Computer Science", "School of Engineering", "UG", "4", "160", ...identityExample]],
  toRows: (d) =>
    d.programs.map((p) => {
      const campus = campusOfDepartment(d, p.departmentId);
      return [
        p.name,
        p.code,
        d.departments.find((x) => x.id === p.departmentId)?.name ?? "",
        d.schools.find((s) => s.id === p.schoolId)?.name ?? schoolOfDept(d, p.departmentId),
        p.degreeType,
        String(p.durationYears ?? ""),
        String(p.totalCredits ?? ""),
        ...identityValues(d, campus?.name ?? "", campus?.code ?? ""),
      ];
    }),
};

export const BATCH_SPEC: EntitySpec = {
  kind: "batches",
  label: "Batch",
  sheet: "Batches",
  description: "Student batches, optionally linked to a program and spanning one or more academic terms.",
  identity: ["name"],
  fields: [
    { key: "name", label: "Batch name", required: true, aliases: ["batch", "class", "group", "batch name"] },
    { key: "department", label: "Department", required: true, aliases: ["department", "dept", "branch"], ref: "departments", refCreatable: true },
    { key: "school", label: "Institute / school", aliases: ["school", "institute", "college"], ref: "schools", refCreatable: false },
    { key: "year", label: "Intake year", aliases: ["year", "intake", "admission year"], numeric: true },
    { key: "kind", label: "Batch type", aliases: ["type", "batch type", "kind"], oneOf: ["Core", "Elective", "Remedial", "Other"] },
    { key: "program", label: "Program (optional)", aliases: ["program", "programme", "degree"], ref: "programs", refCreatable: false },
    { key: "terms", label: "Academic terms", aliases: ["terms", "term", "semesters", "academic terms", "sessions"], ref: "semesters", refCreatable: false, multi: true },
    ...IDENTITY_FIELDS,
  ],
  example: [
    ["CSE-A — 2025 intake", "Computer Science", "School of Engineering", "2025", "Core", "B.Tech Computer Science", "Semester 5;Semester 6", ...identityExample],
  ],
  toRows: (d) =>
    d.batches.map((b) => {
      const campus = campusOfDepartment(d, b.departmentId);
      return [
        b.name,
        d.departments.find((x) => x.id === b.departmentId)?.name ?? "",
        schoolOfDept(d, b.departmentId),
        String(b.year ?? ""),
        batchKindLabel(b.kind),
        d.programs.find((p) => p.id === b.programId)?.name ?? "",
        join(batchTermIds(d, b).map((id) => termLabel(d, id))),
        ...identityValues(d, campus?.name ?? "", campus?.code ?? ""),
      ];
    }),
};

export const SUBJECT_SPEC: EntitySpec = {
  kind: "subjects",
  label: "Subject",
  sheet: "Subjects",
  description: "Subjects/papers taught in a department, optionally with the teaching team (separate several faculty emails with ;).",
  identity: ["code"],
  fields: [
    { key: "code", label: "Subject code", required: true, aliases: ["code", "subject code", "paper code"] },
    { key: "name", label: "Subject name", required: true, aliases: ["subject", "name", "title", "paper"] },
    { key: "department", label: "Department", required: true, aliases: ["department", "dept", "branch"], ref: "departments", refCreatable: true },
    { key: "school", label: "Institute / school", aliases: ["school", "institute", "college"], ref: "schools", refCreatable: false },
    { key: "semester", label: "Semester", aliases: ["semester", "sem", "term"], numeric: true },
    { key: "facultyEmail", label: "Faculty emails", aliases: ["faculty", "faculty email", "faculty emails", "teacher", "teachers", "instructor", "owner"], ref: "faculty", refCreatable: true, multi: true },
    ...IDENTITY_FIELDS,
  ],
  example: [["CS201", "Data Structures & Algorithms", "Computer Science", "School of Engineering", "3", "asha@univ.edu; vikram@univ.edu", ...identityExample]],
  toRows: (d) =>
    d.subjects.map((s) => {
      const campus = campusOfDepartment(d, s.departmentId);
      return [
        s.code,
        s.name,
        d.departments.find((x) => x.id === s.departmentId)?.name ?? "",
        schoolOfDept(d, s.departmentId),
        String(s.semester ?? ""),
        join((s.facultyIds ?? []).map((id) => d.users.find((u) => u.id === id)?.email)),
        ...identityValues(d, campus?.name ?? "", campus?.code ?? ""),
      ];
    }),
};

export const FACULTY_SPEC: EntitySpec = {
  kind: "faculty",
  label: "Staff member",
  sheet: "Faculty",
  description:
    "Staff accounts. Everyone uploaded here is faculty — the Role column is read-only information. Heads of department come from the Departments sheet (HoD email) and deans from the Institutes sheet (Dean email).",
  identity: ["email"],
  fields: [
    { key: "name", label: "Full name", required: true, aliases: ["name", "full name", "staff name", "faculty name"] },
    { key: "email", label: "Email", required: true, aliases: ["email", "email id", "mail", "official email"] },
    { key: "role", label: "Role (read-only — set by assignment)", aliases: ["role", "type"], oneOf: ["faculty", "hod", "dean"] },
    { key: "designation", label: "Designation", aliases: ["designation", "title", "rank", "grade"] },
    { key: "departments", label: "Department(s)", aliases: ["department", "departments", "dept", "branch"], ref: "departments", refCreatable: true, multi: true },
    { key: "campuses", label: "Campus(es)", aliases: ["campus", "campuses", "campus names"], ref: "campuses", refCreatable: false, multi: true },
    { key: "school", label: "Institute(s)", aliases: ["school", "institute", "institutes", "schools", "college"], ref: "schools", refCreatable: true, multi: true },
    { key: "subjects", label: "Subject codes", aliases: ["subjects", "subject codes", "papers"], ref: "subjects", refCreatable: false, multi: true },
    ...IDENTITY_FIELDS,
  ],
  example: [
    ["Dr. Asha Rao", "asha@univ.edu", "faculty", "Assistant Professor", "Computer Science", "Main Campus;Hyderabad Campus", "School of Engineering", "CS201;CS202", ...identityExample],
    ["Prof. Neha Kapoor", "neha@univ.edu", "hod", "Professor", "Computer Science", "Main Campus", "School of Engineering", "", ...identityExample],
  ],
  toRows: (d) =>
    d.users.map((u) => {
      const campus = campusOfDepartment(d, (u.assignments.departmentIds ?? [])[0]);
      return [
        u.name,
        u.email,
        u.role,
        u.designation ?? "",
        join((u.assignments.departmentIds ?? []).map((id) => d.departments.find((x) => x.id === id)?.name)),
        // Every campus the person works at: explicit picks plus their institutes'.
        join(
          [
            ...new Set([
              ...(u.assignments.campusIds ?? []),
              ...(u.assignments.schoolIds ?? [])
                .map((id) => d.schools.find((x) => x.id === id)?.campusId)
                .filter(Boolean) as string[],
            ]),
          ].map((id) => d.campuses.find((c) => c.id === id)?.name),
        ),
        join((u.assignments.schoolIds ?? []).map((id) => d.schools.find((x) => x.id === id)?.name)),
        join((u.assignments.subjectIds ?? []).map((id) => d.subjects.find((x) => x.id === id)?.code)),
        ...identityValues(d, campus?.name ?? "", campus?.code ?? ""),
      ];
    }),
};

export const ASSIGNMENT_SPEC: EntitySpec = {
  kind: "assignments",
  label: "Assignment",
  sheet: "Assignments",
  description: "Links a subject to the faculty who teach it (separate several emails with ;) and the batches that study it.",
  identity: ["subjectCode", "batch", "facultyEmail"],
  fields: [
    { key: "subjectCode", label: "Subject code", required: true, aliases: ["subject", "subject code", "code", "paper code"], ref: "subjects", refCreatable: false },
    { key: "facultyEmail", label: "Faculty emails", aliases: ["faculty", "faculty email", "faculty emails", "teacher", "teachers", "instructor"], ref: "faculty", refCreatable: false, multi: true },
    { key: "batch", label: "Batch", aliases: ["batch", "class", "group"], ref: "batches", refCreatable: false },
    { key: "school", label: "Institute / school", aliases: ["school", "institute", "college"], ref: "schools", refCreatable: false },
    ...IDENTITY_FIELDS,
  ],
  example: [
    ["CS201", "asha@univ.edu; vikram@univ.edu", "", "School of Engineering", ...identityExample],
    ["CS201", "asha@univ.edu", "CSE-A — 2025 intake", "School of Engineering", ...identityExample],
    ["CS201", "vikram@univ.edu", "CSE-B — 2025 intake", "School of Engineering", ...identityExample],
  ],
  toRows: (d) => {
    const email = (id: string) => d.users.find((u) => u.id === id)?.email;
    const rows: string[][] = [];
    d.subjects.forEach((s) => {
      const campus = campusOfDepartment(d, s.departmentId);
      const tail = [schoolOfDept(d, s.departmentId), ...identityValues(d, campus?.name ?? "", campus?.code ?? "")];
      // One row without a batch carries the subject-wide teaching team…
      rows.push([s.code, join((s.facultyIds ?? []).map(email)), "", ...tail]);
      // …then one row per enrolled batch, carrying only a real per-batch override.
      d.batches
        .filter((b) => b.subjectIds.includes(s.id))
        .forEach((b) => {
          const perBatch = d.subjectBatchTeaching.find((t) => t.subjectId === s.id && t.batchId === b.id);
          rows.push([s.code, join((perBatch?.facultyIds ?? []).map(email)), b.name, ...tail]);
        });
    });
    return rows;
  },
};


export const SPECS: Record<EntityKind, EntitySpec> = {
  campuses: CAMPUS_SPEC,
  terms: TERM_SPEC,
  schools: SCHOOL_SPEC,
  departments: DEPARTMENT_SPEC,
  programs: PROGRAM_SPEC,
  batches: BATCH_SPEC,
  subjects: SUBJECT_SPEC,
  faculty: FACULTY_SPEC,
  assignments: ASSIGNMENT_SPEC,
};

export const SPEC_LIST: EntitySpec[] = [
  CAMPUS_SPEC, TERM_SPEC, SCHOOL_SPEC, DEPARTMENT_SPEC, PROGRAM_SPEC, BATCH_SPEC, SUBJECT_SPEC, FACULTY_SPEC, ASSIGNMENT_SPEC,
];
