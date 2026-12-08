import { toast } from "sonner";
import { DEFAULT_RELEASE_ZONE, migrateSchedules, releaseErrors, type ItemRelease } from "@/lib/ops/releases";
import type { PublicationPool } from "@/lib/ops/published-pool";
import { editTransitionErrors, freezePublishedAssessments, preparePublicationTransition } from "@/lib/ops/edit-locks";
import { assessmentsInProgress } from "@/components/academic/assessment/assessment-attempt-store";
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { QuestionPin, SetBucket } from "@/lib/ops/set-buckets";
import { normalizeKey } from "@/lib/entityMatch";
import { audioAfterEdit, spokenTextOf } from "@/lib/ops/tts";
import { describeDeletion, deletionAuditDetail } from "@/lib/ops/deletion";
import { buildAcademicOverrides, getAcademicOverrides, publishAcademicOverrides } from "./academic-bridge";
import {
  mergeTutorConfig,
  tutorConfigId,
  type TutorConfig,
  type TutorConfigRecord,
  type TutorScope,
} from "./tutor-config";

export type { TutorConfig, TutorConfigRecord, TutorScope } from "./tutor-config";

// ----- Types -----
export type Role = "faculty" | "hod" | "dean";

export interface School {
  id: string;
  name: string;
  /** Primary dean — always the first entry of `deanIds`, kept for single-name readers. */
  deanId?: string;
  /** Every dean attached to this institute. An institute can have several. */
  deanIds?: string[];
  code?: string;
  description?: string;
  /** Campus this institute physically sits on. Always set after the campus migration. */
  campusId?: string;
  /** False when switched off by Operations Admin; missing means active. */
  active?: boolean;
}
/** A physical campus of a partner university. Institutes hang off a campus. */
export interface Campus {
  id: string;
  institutionId: string;
  name: string;
  /** Always an extension of the partner code, e.g. "KLU-VJA". */
  code: string;
  city?: string;
  contactEmail?: string;
  /** False when switched off by Operations Admin; missing means active. */
  active?: boolean;
}
export interface Department { id: string; name: string; schoolId: string; hodId?: string }
export interface Subject {
  id: string;
  code: string;
  name: string;
  departmentId: string;
  /** Program this subject belongs to (optional). */
  programId?: string;
  /** Primary teacher — always the first member of `facultyIds`, kept for single-name readers. */
  facultyId: string;
  /** Teaching team: every teacher assigned to the subject (no special lead). */
  facultyIds: string[];
  semester: number;
  /** Academic term this subject is offered in (optional). */
  semesterId?: string;
}
export interface Section { id: string; name: string; departmentId: string }
export interface Semester {
  id: string;
  code: string;
  label: string;
  /** Partner-wide fallback dates. Each campus sets its own in `campusTerms`. */
  startDate: string;
  endDate: string;
  isCurrent: boolean;
}
/**
 * One campus's schedule for a shared term: its own dates and whether the term
 * is the active one on that campus.
 */
export interface CampusTerm {
  id: string;
  campusId: string;
  semesterId: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
}
/** Optional institute-level dates for a campus term. Missing rows inherit the campus schedule. */
export interface InstituteTerm {
  id: string;
  schoolId: string;
  semesterId: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
}
export interface Student {
  id: string;
  name: string;
  email: string;
  /** Institution roll / registration number — the strongest identity key. */
  rollNo?: string;
  departmentId: string;
  /** Optional degree program; it must belong to the student's home department. */
  programId?: string;
  /** Legacy grouping retained for older academic analytics; Ops no longer exposes it. */
  sectionId: string;
  enrolledSubjectIds: string[];
}
export interface Assignments {
  /** Campuses this person works at. A teacher can span several campuses. */
  campusIds?: string[];
  schoolIds?: string[];
  departmentIds?: string[];
  /** Programs the person is mapped to — must belong to their picked departments. */
  programIds?: string[];
  subjectIds?: string[];
}
export interface AdminUser {
  id: string;
  name: string;
  email: string;
  /** Derived from the posts a person holds; "faculty" unless made HoD/Dean. */
  role: Role;
  /** Real-world title (Assistant Professor, Lab Instructor…). Reference only. */
  designation?: string;
  assignments: Assignments;
}
export interface Assessment {
  id: string;
  title: string;
  subjectId: string;
  semesterId: string;
  type: "quiz" | "midterm" | "final" | "assignment";
  status: "draft" | "published";
  dueDate: string;
}
export interface AssessmentAttempt {
  id: string;
  assessmentId: string;
  semesterId: string;
  studentId: string;
  score: number | null; // null = pending grading
  completedAt: string;
}
export interface LearningProgress {
  studentId: string;
  subjectId: string;
  semesterId: string;
  completion: number; // 0..100
  practiceMinutes: number; // cumulative practice time spent by this student on this subject
  lastActive: string;
  weakTopics: string[];
}
export interface LearningMaterial {
  id: string;
  subjectId: string;
  title: string;
  kind: "video" | "reading" | "slides";
  updatedAt: string;
}
export interface PracticeSet {
  id: string;
  subjectId: string;
  title: string;
  questionCount: number;
}
export interface Chapter { id: string; subjectId: string; name: string; order: number }
export interface Topic { id: string; chapterId: string; name: string }

// ----- Seed -----
const schools: School[] = [
  { id: "sch_eng", name: "School of Engineering", campusId: "cam_klu_main" },
  { id: "sch_sci", name: "School of Sciences", campusId: "cam_klu_main" },
];

const departments: Department[] = [
  { id: "dep_cse", name: "Computer Science", schoolId: "sch_eng" },
  { id: "dep_ece", name: "Electronics & Comm", schoolId: "sch_eng" },
  { id: "dep_math", name: "Mathematics", schoolId: "sch_sci" },
];

const sections: Section[] = [
  { id: "sec_cse_a", name: "CSE-A", departmentId: "dep_cse" },
  { id: "sec_cse_b", name: "CSE-B", departmentId: "dep_cse" },
  { id: "sec_cse_c", name: "CSE-C", departmentId: "dep_cse" },
  { id: "sec_ece_a", name: "ECE-A", departmentId: "dep_ece" },
  { id: "sec_math_a", name: "MATH-A", departmentId: "dep_math" },
];

const semesters: Semester[] = [
  { id: "sem_2024_odd", code: "2024-ODD", label: "Aug–Dec 2024", startDate: "2024-08-01", endDate: "2024-12-15", isCurrent: false },
  { id: "sem_2025_even", code: "2025-EVEN", label: "Jan–May 2025", startDate: "2025-01-10", endDate: "2025-05-30", isCurrent: false },
  { id: "sem_2025_odd", code: "2025-ODD", label: "Aug–Dec 2025", startDate: "2025-08-01", endDate: "2025-12-15", isCurrent: true },
];

const subjects: Subject[] = [
  { id: "sub_dsa", code: "CS201", name: "Data Structures", departmentId: "dep_cse", facultyId: "u_fac1", facultyIds: ["u_fac1"], semester: 3 },
  { id: "sub_os", code: "CS305", name: "Operating Systems", departmentId: "dep_cse", facultyId: "u_fac1", facultyIds: ["u_fac1"], semester: 5 },
  { id: "sub_dbms", code: "CS307", name: "Database Management Systems (DBMS)", departmentId: "dep_cse", facultyId: "u_fac2", facultyIds: ["u_fac2"], semester: 5 },
  { id: "sub_algo", code: "CS401", name: "Algorithms", departmentId: "dep_cse", facultyId: "u_fac2", facultyIds: ["u_fac2"], semester: 7 },
  { id: "sub_cs_pf", code: "CS101", name: "Programming Fundamentals", departmentId: "dep_cse", facultyId: "u_fac5", facultyIds: ["u_fac5"], semester: 1 },
  { id: "sub_cs_dm", code: "CS103", name: "Discrete Mathematics", departmentId: "dep_cse", facultyId: "u_fac5", facultyIds: ["u_fac5"], semester: 1 },
  { id: "sub_cs_oop", code: "CS202", name: "Object-Oriented Programming", departmentId: "dep_cse", facultyId: "u_fac5", facultyIds: ["u_fac5"], semester: 3 },
  { id: "sub_cs_coa", code: "CS203", name: "Computer Organization & Architecture", departmentId: "dep_cse", facultyId: "u_fac6", facultyIds: ["u_fac6"], semester: 3 },
  { id: "sub_cs_net", code: "CS301", name: "Computer Networks", departmentId: "dep_cse", facultyId: "u_fac6", facultyIds: ["u_fac6"], semester: 5 },
  { id: "sub_cs_toc", code: "CS303", name: "Theory of Computation", departmentId: "dep_cse", facultyId: "u_fac6", facultyIds: ["u_fac6"], semester: 5 },
  { id: "sub_cs_se", code: "CS309", name: "Software Engineering", departmentId: "dep_cse", facultyId: "u_fac7", facultyIds: ["u_fac7"], semester: 5 },
  { id: "sub_cs_web", code: "CS311", name: "Web Technologies", departmentId: "dep_cse", facultyId: "u_fac7", facultyIds: ["u_fac7"], semester: 5 },
  { id: "sub_cs_comp", code: "CS403", name: "Compilers", departmentId: "dep_cse", facultyId: "u_fac7", facultyIds: ["u_fac7"], semester: 7 },
  { id: "sub_cs_ai", code: "CS405", name: "Artificial Intelligence", departmentId: "dep_cse", facultyId: "u_fac8", facultyIds: ["u_fac8"], semester: 7 },
  { id: "sub_cs_ml", code: "CS407", name: "Machine Learning", departmentId: "dep_cse", facultyId: "u_fac8", facultyIds: ["u_fac8"], semester: 7 },
  { id: "sub_cs_cloud", code: "CS409", name: "Cloud Computing", departmentId: "dep_cse", facultyId: "u_fac8", facultyIds: ["u_fac8"], semester: 7 },
  { id: "sub_cs_sec", code: "CS411", name: "Cybersecurity", departmentId: "dep_cse", facultyId: "u_fac9", facultyIds: ["u_fac9"], semester: 7 },
  { id: "sub_cs_mob", code: "CS413", name: "Mobile App Development", departmentId: "dep_cse", facultyId: "u_fac9", facultyIds: ["u_fac9"], semester: 7 },
  { id: "sub_cs_bd", code: "CS501", name: "Big Data Analytics", departmentId: "dep_cse", facultyId: "u_fac9", facultyIds: ["u_fac9"], semester: 7 },
  { id: "sub_cs_gfx", code: "CS503", name: "Computer Graphics", departmentId: "dep_cse", facultyId: "u_fac10", facultyIds: ["u_fac10"], semester: 5 },
  { id: "sub_cs_hci", code: "CS505", name: "Human-Computer Interaction", departmentId: "dep_cse", facultyId: "u_fac10", facultyIds: ["u_fac10"], semester: 5 },
  { id: "sub_cs_ds", code: "CS507", name: "Distributed Systems", departmentId: "dep_cse", facultyId: "u_fac10", facultyIds: ["u_fac10"], semester: 7 },
  { id: "sub_cs_emb", code: "CS509", name: "Embedded Systems", departmentId: "dep_cse", facultyId: "u_fac10", facultyIds: ["u_fac10"], semester: 7 },
  { id: "sub_dsp", code: "EC303", name: "Digital Signal Processing", departmentId: "dep_ece", facultyId: "u_fac3", facultyIds: ["u_fac3"], semester: 5 },
  { id: "sub_emag", code: "EC202", name: "Electromagnetics", departmentId: "dep_ece", facultyId: "u_fac3", facultyIds: ["u_fac3"], semester: 3 },
  { id: "sub_la", code: "MA201", name: "Linear Algebra", departmentId: "dep_math", facultyId: "u_fac4", facultyIds: ["u_fac4"], semester: 3 },
  { id: "sub_calc", code: "MA101", name: "Calculus", departmentId: "dep_math", facultyId: "u_fac4", facultyIds: ["u_fac4"], semester: 1 },
];

const users: AdminUser[] = [
  { id: "u_fac1", name: "Dr. Asha Rao", email: "asha@univ.edu", role: "faculty", designation: "Associate Professor", assignments: { subjectIds: ["sub_dsa", "sub_os"], departmentIds: ["dep_cse"] } },
  { id: "u_fac2", name: "Dr. Vikram Patel", email: "vikram@univ.edu", role: "faculty", designation: "Professor", assignments: { subjectIds: ["sub_dbms", "sub_algo"], departmentIds: ["dep_cse"] } },
  { id: "u_fac3", name: "Dr. Meera Iyer", email: "meera@univ.edu", role: "faculty", designation: "Assistant Professor", assignments: { subjectIds: ["sub_dsp", "sub_emag"], departmentIds: ["dep_ece"] } },
  { id: "u_fac4", name: "Dr. Rohan Joshi", email: "rohan@univ.edu", role: "faculty", designation: "Assistant Professor", assignments: { subjectIds: ["sub_la", "sub_calc"], departmentIds: ["dep_math"] } },
  { id: "u_fac5", name: "Dr. Priya Menon", email: "priya@univ.edu", role: "faculty", designation: "Associate Professor", assignments: { subjectIds: ["sub_cs_pf", "sub_cs_dm", "sub_cs_oop"], departmentIds: ["dep_cse"] } },
  { id: "u_fac6", name: "Dr. Arjun Desai", email: "arjun@univ.edu", role: "faculty", assignments: { subjectIds: ["sub_cs_coa", "sub_cs_net", "sub_cs_toc"], departmentIds: ["dep_cse"] } },
  { id: "u_fac7", name: "Dr. Kavya Nair", email: "kavya@univ.edu", role: "faculty", assignments: { subjectIds: ["sub_cs_se", "sub_cs_web", "sub_cs_comp"], departmentIds: ["dep_cse"] } },
  { id: "u_fac8", name: "Dr. Rahul Kulkarni", email: "rahul@univ.edu", role: "faculty", assignments: { subjectIds: ["sub_cs_ai", "sub_cs_ml", "sub_cs_cloud"], departmentIds: ["dep_cse"] } },
  { id: "u_fac9", name: "Dr. Sneha Bhat", email: "sneha@univ.edu", role: "faculty", assignments: { subjectIds: ["sub_cs_sec", "sub_cs_mob", "sub_cs_bd"], departmentIds: ["dep_cse"] } },
  { id: "u_fac10", name: "Dr. Karthik Iyer", email: "karthik@univ.edu", role: "faculty", assignments: { subjectIds: ["sub_cs_gfx", "sub_cs_hci", "sub_cs_ds", "sub_cs_emb"], departmentIds: ["dep_cse"] } },
  { id: "u_hod1", name: "Prof. Neha Kapoor", email: "neha@univ.edu", role: "hod", designation: "Professor", assignments: { departmentIds: ["dep_cse"] } },
  { id: "u_hod2", name: "Prof. Sanjay Gupta", email: "sanjay@univ.edu", role: "hod", designation: "Professor", assignments: { departmentIds: ["dep_ece"] } },
  { id: "u_dean1", name: "Prof. Anil Verma", email: "anil@univ.edu", role: "dean", designation: "Senior Professor", assignments: { schoolIds: ["sch_eng"], departmentIds: ["dep_cse", "dep_ece"] } },
];

// Deterministic pseudo-random
function rand(seed: number) {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}
const r = rand(42);

const students: Student[] = [];
const enrollSpecs: Array<[string, string, string[]]> = [
  ["sec_cse_a", "dep_cse", [
    "sub_os", "sub_dbms", "sub_cs_net", "sub_cs_toc", "sub_cs_se", "sub_cs_web",
    "sub_cs_gfx", "sub_cs_hci", "sub_dsa", "sub_cs_oop", "sub_cs_coa",
  ]],
  ["sec_cse_b", "dep_cse", [
    "sub_algo", "sub_cs_comp", "sub_cs_ai", "sub_cs_ml", "sub_cs_cloud",
    "sub_cs_sec", "sub_cs_mob", "sub_cs_bd", "sub_cs_ds", "sub_cs_emb", "sub_dbms",
  ]],
  ["sec_cse_c", "dep_cse", [
    "sub_cs_pf", "sub_cs_dm", "sub_cs_oop", "sub_cs_coa", "sub_dsa",
  ]],
  ["sec_ece_a", "dep_ece", ["sub_dsp", "sub_emag"]],
  ["sec_math_a", "dep_math", ["sub_la", "sub_calc"]],
];
const firstNames = ["Aarav","Diya","Ishaan","Saanvi","Vihaan","Anika","Arjun","Kiara","Reyansh","Myra","Aditya","Pari","Krish","Riya","Dev","Tara","Aryan","Zara","Kabir","Avni"];
const lastNames = ["Sharma","Patel","Reddy","Iyer","Khan","Gupta","Nair","Singh","Joshi","Bose"];
let sid = 1;
for (const [secId, depId, subs] of enrollSpecs) {
  const n = 35 + Math.floor(r() * 10);
  for (let i = 0; i < n; i++) {
    const name = `${firstNames[Math.floor(r() * firstNames.length)]} ${lastNames[Math.floor(r() * lastNames.length)]}`;
    students.push({
      id: `stu_${sid}`,
      name,
      email: `student${sid}@univ.edu`,
      departmentId: depId,
      sectionId: secId,
      enrolledSubjectIds: subs,
    });
    sid++;
  }
}

const semesterBias: Record<string, number> = {
  sem_2024_odd: -6,
  sem_2025_even: -2,
  sem_2025_odd: 0,
};
const semesterCompletionBias: Record<string, number> = {
  sem_2024_odd: -10,
  sem_2025_even: -4,
  sem_2025_odd: 0,
};

const assessments: Assessment[] = [];
const attempts: AssessmentAttempt[] = [];
let aid = 1, atid = 1;
for (const sem of semesters) {
  const semStart = new Date(sem.startDate).getTime();
  const semEnd = new Date(sem.endDate).getTime();
  for (const sub of subjects) {
    for (const t of ["quiz", "midterm", "final"] as const) {
      const dueOffset = t === "quiz" ? 0.25 : t === "midterm" ? 0.55 : 0.95;
      const due = new Date(semStart + (semEnd - semStart) * dueOffset);
      const isCurrent = sem.isCurrent;
      const status: Assessment["status"] = isCurrent && t === "final" ? "draft" : "published";
      const a: Assessment = {
        id: `as_${aid++}`,
        title: `${sub.code} ${t === "quiz" ? "Quiz 1" : t === "midterm" ? "Midterm" : "Final Exam"}`,
        subjectId: sub.id,
        semesterId: sem.id,
        type: t,
        status,
        dueDate: isCurrent && t === "final"
          ? new Date(Date.now() + 10 * 86400000).toISOString()
          : isCurrent && t === "midterm"
          ? new Date(Date.now() + 5 * 86400000).toISOString()
          : due.toISOString(),
      };
      assessments.push(a);
      if (a.status !== "published") continue;
      const subStudents = students.filter((s) => s.enrolledSubjectIds.includes(sub.id));
      for (const stu of subStudents) {
        if (r() < 0.1) continue;
        const base = 55 + r() * 40 + semesterBias[sem.id];
        const pending = isCurrent && t === "quiz" && r() < 0.08;
        attempts.push({
          id: `att_${atid++}`,
          assessmentId: a.id,
          semesterId: sem.id,
          studentId: stu.id,
          score: pending ? null : Math.max(20, Math.min(100, Math.round(base))),
          completedAt: new Date(semStart + r() * (semEnd - semStart)).toISOString(),
        });
      }
    }
  }
}

const facultyPracticeMultiplier: Record<string, number> = {
  u_fac1: 1.30, u_fac2: 0.95, u_fac3: 1.05, u_fac4: 0.80, u_fac5: 1.25,
  u_fac6: 0.70, u_fac7: 1.15, u_fac8: 1.40, u_fac9: 0.90, u_fac10: 1.00,
};
const subjectFacultyId: Record<string, string> = Object.fromEntries(
  subjects.map((s) => [s.id, s.facultyIds[0] ?? s.facultyId]),
);

const learningProgress: LearningProgress[] = [];
for (const sem of semesters) {
  const semEnd = new Date(sem.endDate).getTime();
  const semWeight = sem.isCurrent ? 1 : sem.id === "sem_2025_even" ? 0.85 : 0.7;
  for (const stu of students) {
    for (const subId of stu.enrolledSubjectIds) {
      const lastActiveBase = sem.isCurrent
        ? Date.now() - r() * 14 * 86400000
        : semEnd - r() * 30 * 86400000;
      const completion = Math.max(10, Math.min(100, Math.round(30 + r() * 70 + semesterCompletionBias[sem.id])));
      const mult = facultyPracticeMultiplier[subjectFacultyId[subId]] ?? 1;
      const practiceMinutes = Math.round(completion * 1.6 * mult * semWeight * (0.75 + r() * 0.5));
      learningProgress.push({
        studentId: stu.id,
        subjectId: subId,
        semesterId: sem.id,
        completion,
        practiceMinutes,
        lastActive: new Date(lastActiveBase).toISOString(),
        weakTopics: r() > 0.5
          ? ["Recursion", "Pointers", "Normalization", "Concurrency", "Integration"].slice(0, 1 + Math.floor(r() * 2))
          : [],
      });
    }
  }
}

const materials: LearningMaterial[] = subjects.flatMap((s, i) => [
  { id: `mat_${i}_1`, subjectId: s.id, title: `${s.name} — Introduction`, kind: "video", updatedAt: new Date().toISOString() },
  { id: `mat_${i}_2`, subjectId: s.id, title: `${s.name} — Core Reading`, kind: "reading", updatedAt: new Date().toISOString() },
  { id: `mat_${i}_3`, subjectId: s.id, title: `${s.name} — Slides Pack`, kind: "slides", updatedAt: new Date().toISOString() },
]);

const practiceSets: PracticeSet[] = subjects.map((s, i) => ({
  id: `pr_${i}`,
  subjectId: s.id,
  title: `${s.code} Practice Set`,
  questionCount: 20 + Math.floor(r() * 30),
}));

const curriculumBySubject: Record<string, { chapter: string; topics: string[] }[]> = {
  sub_dsa: [
    { chapter: "Arrays & Strings", topics: ["Traversal", "Two Pointers", "Sliding Window"] },
    { chapter: "Linked Lists", topics: ["Singly Linked", "Doubly Linked", "Cycle Detection"] },
    { chapter: "Trees", topics: ["Binary Trees", "BST Operations", "Balancing", "Traversals"] },
    { chapter: "Recursion & Backtracking", topics: ["Base Cases", "N-Queens", "Subsets"] },
  ],
  sub_os: [
    { chapter: "Processes", topics: ["Scheduling", "Context Switching", "IPC"] },
    { chapter: "Memory", topics: ["Paging", "Segmentation", "Virtual Memory"] },
    { chapter: "Concurrency", topics: ["Mutex & Semaphores", "Deadlocks", "Race Conditions"] },
    { chapter: "File Systems", topics: ["Inodes", "Journaling", "Permissions"] },
  ],
  sub_dbms: [
    { chapter: "Foundations", topics: ["Data vs Information", "DBMS vs File Systems", "DBMS Architecture"] },
    { chapter: "Relational Model", topics: ["Keys", "Joins", "Relational Algebra"] },
    { chapter: "SQL Basics", topics: ["SELECT & WHERE", "ORDER BY & LIMIT", "Aggregates & GROUP BY", "Joins in SQL"] },
    { chapter: "Normalization", topics: ["1NF–3NF", "BCNF", "Denormalization"] },
    { chapter: "Transactions", topics: ["ACID", "Isolation Levels", "Locking"] },
    { chapter: "Indexing", topics: ["B-Trees", "Hash Indexes", "Query Plans"] },
  ],
  sub_algo: [
    { chapter: "Greedy", topics: ["Activity Selection", "Huffman Coding"] },
    { chapter: "Dynamic Programming", topics: ["Knapsack", "LIS", "Matrix Chain"] },
    { chapter: "Graphs", topics: ["BFS/DFS", "Shortest Paths", "MST"] },
    { chapter: "Complexity", topics: ["Big-O", "NP-Completeness"] },
  ],
  sub_dsp: [
    { chapter: "Signals", topics: ["Discrete Signals", "Sampling", "Aliasing"] },
    { chapter: "Transforms", topics: ["DFT", "FFT", "Z-Transform"] },
    { chapter: "Filters", topics: ["FIR", "IIR", "Filter Design"] },
  ],
  sub_emag: [
    { chapter: "Electrostatics", topics: ["Coulomb's Law", "Gauss's Law", "Potential"] },
    { chapter: "Magnetostatics", topics: ["Biot-Savart", "Ampere's Law"] },
    { chapter: "Maxwell's Equations", topics: ["Differential Form", "Wave Equation"] },
  ],
  sub_la: [
    { chapter: "Vectors & Spaces", topics: ["Subspaces", "Basis", "Dimension"] },
    { chapter: "Matrices", topics: ["Operations", "Inverse", "Rank"] },
    { chapter: "Eigenvalues", topics: ["Eigenvectors", "Diagonalization", "SVD"] },
  ],
  sub_calc: [
    { chapter: "Limits & Continuity", topics: ["Epsilon-Delta", "L'Hopital"] },
    { chapter: "Differentiation", topics: ["Chain Rule", "Implicit", "Applications"] },
    { chapter: "Integration", topics: ["Substitution", "By Parts", "Definite Integrals"] },
  ],
};

const chapters: Chapter[] = [];
const topics: Topic[] = [];
{
  let cidx = 1, tidx = 1;
  for (const sub of subjects) {
    const defs = curriculumBySubject[sub.id] ?? [
      { chapter: "Foundations", topics: ["Intro", "Key Concepts"] },
      { chapter: "Applications", topics: ["Case Studies", "Practice"] },
    ];
    defs.forEach((d, i) => {
      const cid = `ch_${cidx++}`;
      chapters.push({ id: cid, subjectId: sub.id, name: d.chapter, order: i + 1 });
      for (const tname of d.topics) {
        topics.push({ id: `top_${tidx++}`, chapterId: cid, name: tname });
      }
    });
  }
}

// ----- Cohorts & Library types -----
export type CohortKind = "section" | "subject" | "custom";
export interface Cohort {
  id: string;
  facultyId: string;
  name: string;
  description?: string;
  kind: CohortKind;
  sectionId?: string;
  subjectId?: string;
  studentIds: string[];
  createdAt: string;
}
export type CohortActionStatus = "planned" | "in_progress" | "done";
export interface CohortAction {
  id: string;
  cohortId: string;
  title: string;
  notes?: string;
  dueDate?: string;
  status: CohortActionStatus;
  outcome?: string;
  createdAt: string;
}
export interface LibraryFolder {
  id: string;
  facultyId: string;
  parentId: string | null;
  name: string;
  createdAt: string;
}
export type LibraryItemKind = "pdf" | "ppt" | "video" | "image" | "poster" | "voice" | "link" | "other";
export interface LibraryItem {
  id: string;
  facultyId: string;
  folderId: string | null;
  name: string;
  kind: LibraryItemKind;
  url?: string;
  notes?: string;
  createdAt: string;
}
export interface CohortAssignment {
  id: string;
  cohortId: string;
  targetType: "folder" | "item";
  targetId: string;
  assignedAt: string;
}

// ----- Store -----
// ----- Operations admin types -----
export interface Batch {
  id: string;
  name: string;
  year: number;
  departmentId: string;
  /** Optional degree program. General department batches leave this empty. */
  programId?: string;
  /** Legacy grouping retained for older academic analytics; Ops no longer exposes it. */
  sectionId?: string;
  studentIds: string[];
  subjectIds: string[];
  /** What the batch is for. Students can belong to several batches at once. */
  kind?: BatchKind;
  /** Every academic term this continuing batch spans. */
  semesterIds?: string[];
  /** Legacy single-term value, read only during saved-data reconciliation. */
  semesterId?: string;
}
export type BatchKind = "core" | "elective" | "remedial" | "other";
export const BATCH_KINDS: { value: BatchKind; label: string }[] = [
  { value: "core", label: "Core" },
  { value: "elective", label: "Elective" },
  { value: "remedial", label: "Remedial" },
  { value: "other", label: "Other" },
];
export const batchKindLabel = (k?: BatchKind) =>
  BATCH_KINDS.find((x) => x.value === (k ?? "core"))?.label ?? "Core";
/** Explicit teachers for a subject within one batch. Absent row = no teacher assigned for that batch. */
export interface SubjectBatchTeaching {
  id: string;
  subjectId: string;
  batchId: string;
  facultyIds: string[];
}
export type ContentMaterialKind = "notes" | "pdf" | "video" | "slides" | "reading" | "link";
export interface ContentMaterial {
  id: string;
  subjectId: string;
  chapterId?: string;
  topicId?: string;
  title: string;
  kind: ContentMaterialKind;
  url?: string;
  /** Video/YouTube transcript pasted by the uploader; powers Tutor answers. */
  transcript?: string;
  /** Short summary / reading notes for documents. */
  summary?: string;
  published: boolean;
  updatedAt: string;
}
export interface AuditEntry {
  id: string;
  at: string;
  actor: string;
  action: "create" | "update" | "delete" | "assign";
  entity: string;
  detail: string;
}

// ----- Tenant / client setup types -----
export interface Institution {
  timeZone?: string;
  id: string;
  name: string;
  shortName: string;
  /** Short identification code shown under the partner name, e.g. "KLU". */
  code: string;
  logoText: string;
  brandAccent: string;
  contactEmail: string;
  website: string;
  gradingScheme: "percentage" | "gpa10" | "gpa4";
  passMark: number;
  ragRed: number;   // below this = red
  ragGreen: number; // at or above this = green
  weakTopicThreshold: number;
  isDemo?: boolean;
}
export interface Program {
  id: string;
  institutionId: string;
  name: string;
  code: string;
  degreeType: "UG" | "PG" | "Diploma" | "PhD";
  schoolId: string;
  departmentId: string;
  /** Campuses this program is offered at. Falls back to the department's campus when unset. */
  campusIds?: string[];
  /** All institutes / departments this program is linked to (first = primary). */
  schoolIds?: string[];
  departmentIds?: string[];
  durationYears: number;
  totalCredits: number;
}
export type BloomAxisKey = "remember" | "understand" | "apply" | "analyze" | "evaluate";
/** Bloom levels a question can carry — the five axis levels plus "create" (BTL-1…BTL-6). */
export type QuestionBloomLevel = BloomAxisKey | "create";
/** Text-to-speech audio state for spoken (viva/voice) questions. */
/** queued → generating (processing) → ready (completed) / failed. */
export type TtsStatus = "not_generated" | "queued" | "generating" | "ready" | "failed";
export interface SubjectMeta {
  subjectId: string;
  credits: number;
  type: "core" | "elective" | "lab";
  description: string;
  outcomes: string[];
  bloomTargets: Record<BloomAxisKey, number>;
  academicSubjectId?: string; // links this subject to an Academic Agent subject
}
export interface TopicMeta {
  topicId: string;
  difficulty: "easy" | "medium" | "hard";
  bloomLevel: BloomAxisKey;
  estimatedMinutes: number;
  published: boolean;
  assessed: boolean;
}
export interface FlashcardItem {
  id: string;
  subjectId: string;
  topicId?: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  published: boolean;
}
export interface LessonBinding {
  id: string;
  subjectId: string;
  topicId: string;
  lessonKey: string;
  published: boolean;
}
export interface OpsPracticeSet {
  releases?: ItemRelease[];
  requireContentOpen?: boolean;
  /** Set filters (every mode, every bucket): chapter OR topic, one difficulty, any of the BTL levels. */
  filterChapterIds?: string[];
  filterTopicIds?: string[];
  filterDifficulty?: "easy" | "medium" | "hard";
  filterBtl?: QuestionBloomLevel[];
  /** MCQ (multiple) marking; default full. */
  multiMarking?: "full" | "partial";
  /** Replaces shuffleQuestions. "within" only applies in Buckets mode. */
  shuffleMode?: "none" | "within" | "all";
  /** Prefer questions the student has not seen in earlier attempts. */
  avoidRepeat?: boolean;
  /** False = deleted (deactivated): kept for past attempts, hidden everywhere. */
  active?: boolean;
  /** Spoken questions need ready audio before the set can be published. */
  audioRequired?: boolean;
  /** Generate examiner audio for spoken questions in the selected buckets. */
  ttsEnabled?: boolean;
  id: string;
  subjectId: string;
  topicId?: string;
  title: string;
  difficulty: "Easy" | "Mixed" | "Hard";
  questionCount: number;
  bloomMix: BloomAxisKey[];
  published: boolean;
  /** Learning outcome this set/paper targets (required in the form). */
  outcome?: string;
  /** Questions per attempt (required in the form, ≥1). */
  totalQuestions?: number;
  /** Auto mode: questions drawn per bucket (topicId for practice, chapterId for assessments). */
  bucketCounts?: Record<string, number>;
  /** "any" = no difficulty constraint; "counts" = draw exactly difficultyCounts per level. */
  difficultyMode?: "any" | "counts";
  difficultyCounts?: { easy: number; medium: number; hard: number };
  btlMode?: "any" | "counts";
  btlCounts?: Record<QuestionBloomLevel, number>;
  /**
   * manual = fixed list of bank questions, auto = drawn from the bank at attempt
   * time, custom = questions authored inside this set only.
   */
  mode?: "manual" | "auto" | "custom" | "buckets";
  /** Buckets mode: attached named buckets in order, and questions pinned to positions. */
  setBuckets?: SetBucket[];
  questionPins?: QuestionPin[];
  questionIds?: string[];
  /** Questions authored for this set alone (mode = "custom"). */
  customQuestions?: QuestionItem[];
  chapterId?: string;
  shuffleQuestions?: boolean;
  shuffleOptions?: boolean;
  reveal?: "immediate" | "end";
  timeLimitMinutes?: number;
  retakes?: number;
  /** Computer-adaptive test: questions are chosen live from the bank. */
  adaptive?: boolean;
  adaptiveStart?: "easy" | "medium" | "hard";
  adaptiveLength?: number;
  adaptiveMinQuestions?: number;
  adaptiveEarlyStop?: boolean;
  adaptiveCoverage?: "spread" | "weakest";
  /** How tight the confidence must be before the test may stop early. */
  adaptivePrecision?: "standard" | "high";
}
/** Simulated proctoring settings for an assessment. */
export interface OpsProctoringSettings {
  camera: boolean;
  microphone: boolean;
  fullScreen: boolean;
  tabSwitchLimit: number;
}

export interface OpsAssessment {
  releases?: ItemRelease[];
  requireContentOpen?: boolean;
  /** Frozen pool membership for this publication; rebuilt only on republish. */
  publicationPool?: PublicationPool;
  /** Set filters (every mode, every bucket): chapter OR topic, one difficulty, any of the BTL levels. */
  filterChapterIds?: string[];
  filterTopicIds?: string[];
  filterDifficulty?: "easy" | "medium" | "hard";
  filterBtl?: QuestionBloomLevel[];
  /** MCQ (multiple) marking; default full. */
  multiMarking?: "full" | "partial";
  /** Replaces shuffleQuestions. "within" only applies in Buckets mode. */
  shuffleMode?: "none" | "within" | "all";
  /** Prefer questions the student has not seen in earlier attempts. */
  avoidRepeat?: boolean;
  /** False = deleted (deactivated): kept for past attempts, hidden everywhere. */
  active?: boolean;
  /** Generate examiner audio for spoken questions in the selected buckets. */
  ttsEnabled?: boolean;
  id: string;
  subjectId: string;
  title: string;
  chapterIds: string[];
  /** Learning outcome this set/paper targets (required in the form). */
  outcome?: string;
  /** Questions per attempt (required in the form, ≥1). */
  totalQuestions?: number;
  /** Auto mode: questions drawn per bucket (topicId for practice, chapterId for assessments). */
  bucketCounts?: Record<string, number>;
  /** "any" = no difficulty constraint; "counts" = draw exactly difficultyCounts per level. */
  difficultyMode?: "any" | "counts";
  difficultyCounts?: { easy: number; medium: number; hard: number };
  btlMode?: "any" | "counts";
  btlCounts?: Record<QuestionBloomLevel, number>;
  durationMinutes: number;
  opensOn: string;
  closesOn: string;
  attemptsAllowed: number;
  published: boolean;
  instructions?: string;
  mode?: "manual" | "auto" | "custom" | "buckets";
  /** Buckets mode: attached named buckets in order, and questions pinned to positions. */
  setBuckets?: SetBucket[];
  questionPins?: QuestionPin[];
  questionIds?: string[];
  /** Questions authored for this assessment alone (mode = "custom"). */
  customQuestions?: QuestionItem[];
  questionCount?: number;
  /** Auto mode: only pull questions at this difficulty ("Mixed" = no filter). */
  difficulty?: "Easy" | "Mixed" | "Hard";
  /** Auto mode: restrict the draw to these Bloom levels (empty = all levels). */
  bloomMix?: BloomAxisKey[];
  totalMarks?: number;
  passMark?: number;
  negativeMarking?: number;
  shuffleQuestions?: boolean;
  proctored?: boolean;
  proctoring?: OpsProctoringSettings;
  /** Computer-adaptive assessment: questions are chosen live from the bank. */
  adaptive?: boolean;
  adaptiveStart?: "easy" | "medium" | "hard";
  adaptiveLength?: number;
  adaptiveMinQuestions?: number;
  adaptiveEarlyStop?: boolean;
  adaptiveCoverage?: "spread" | "weakest";
  adaptivePrecision?: "standard" | "high";
  /** Viva voce assessment — the AI avatar asks, the student answers by voice on camera. */
  viva?: boolean;
  /** Per-question thinking time before the recording window opens (seconds). */
  vivaThinkSeconds?: number;
  /** Per-question answer recording window (seconds). */
  vivaAnswerSeconds?: number;
  /** Deterministic follow-up probes the examiner asks after the answer (0–2). */
  vivaFollowUps?: number;
  /** Allow the candidate to re-record an answer once. */
  vivaRetake?: boolean;
}

/** A batch-wise window for one assessment. */
export interface AssessmentSchedule {
  id: string;
  assessmentId: string;
  batchId: string;
  sectionId?: string;
  opensAt: string; // ISO-ish "YYYY-MM-DDTHH:mm"
  closesAt: string;
  /** Deadline shown to students; defaults to closesAt when unset. */
  dueAt?: string;
  allowLate?: boolean;
  status: "scheduled" | "live" | "closed";
}

export type QuestionType =
  | "mcq"
  | "multi"
  | "truefalse"
  | "short"
  | "video"
  | "essay"
  | "code"
  | "voice";

/** Media attached to a question stem (or an option). */
export interface QuestionMedia {
  kind: "image" | "video" | "youtube" | "audio";
  url: string;
  caption?: string;
}

/** Reusable question in the subject question bank. */
export interface QuestionItem {
  id: string;
  subjectId: string;
  /** Which independent bank this question belongs to (absent = practice). */
  bank?: "practice" | "assessment";
  /** Viva voce question — spoken, avatar-led; allowed in both banks. */
  viva?: boolean;
  /** Required for assessment-bank questions. */
  chapterId?: string;
  /** Required for practice-bank questions. */
  topicId?: string;
  type: QuestionType;
  stem: string;
  options: string[];
  /** Indexes of correct options (written answers use answerText / rubricPoints). */
  correctIndexes: number[];
  answerText?: string;
  explanation: string;
  /** Lowest selected BTL level (kept for paper allocation). */
  bloomLevel: QuestionBloomLevel;
  /** Every BTL level this question sits at (at least one, no repeats). */
  bloomLevels?: QuestionBloomLevel[];
  /** Required on every question. */
  difficulty: "easy" | "medium" | "hard";
  /** False = deactivated ("deleted"): kept for past attempts, never used or counted. */
  active?: boolean;
  /** Practice-bank MCQ (multiple): follow the set's marking, or force full / partial. */
  marking?: "set" | "full" | "partial";
  /** Text / Video answers: hints shown to the student (max 20). */
  tips?: string[];
  marks: number;
  tags: string[];
  published: boolean;
  /** Spoken (viva/voice) questions: text the examiner speaks (defaults to the stem). */
  ttsText?: string;
  /** Generated audio link; empty = not generated. */
  ttsUrl?: string;
  ttsStatus?: TtsStatus;
  ttsError?: string;
  /** Times audio reached ready (0/absent = never generated). */
  ttsVersion?: number;
  /** Effective text for the latest completed result; protects against stale job results. */
  ttsSourceText?: string;
  /** Effective text changed after a prior save; schedule fresh audio (including a previously failed job). */
  ttsNeedsRegeneration?: boolean;
  /** Spoken questions: expected answer. */
  answer?: string;
  subtopic?: string;
  technicalTerms?: string[];
  prerequisites?: string[];
  /** Optional image/video shown with the question stem. */
  media?: QuestionMedia;
  /** Optional image URL per option, index-aligned with `options`. */
  optionMedia?: (string | null)[];
  /** Written / code / spoken answers: what a good answer covers. */
  rubricPoints?: string[];
  /** Essay word band. */
  wordMin?: number;
  wordMax?: number;
  /** Code answers. */
  language?: string;
  starterCode?: string;
  /** Voice answers. */
  maxRecordSeconds?: number;
}


/** A named group of questions inside one bank; a question can sit in several buckets. */
export interface QuestionBucket {
  id: string;
  subjectId: string;
  bank: "practice" | "assessment";
  name: string;
  questionIds: string[];
  /** False = soft-deleted. */
  active?: boolean;
}

/** A lesson authored (or imported) inside the Operations portal. */
export interface AuthoredLesson {
  id: string;
  subjectId: string;
  topicId: string;
  /** Full lesson JSON matching the student Learn-tab schema. */
  lesson: unknown;
  published: boolean;
  updatedAt: string;
}

/** How much of a subject a batch may access at once. */
export type ContentAccessMode = "open" | "sequential" | "scheduled";

/** Per-batch, per-subject release policy. */
export interface BatchContentAccess {
  /** `${batchId}::${subjectId}` */
  id: string;
  batchId: string;
  subjectId: string;
  mode: ContentAccessMode;
  /** Sequential rules. */
  requireMaterials: boolean;
  requirePractice: boolean;
  /** Minimum practice score (%) that counts a topic as finished. */
  passMark: number;
  /** Assessments follow the same gate as topics. */
  gateAssessments: boolean;
  updatedAt: string;
}

/** A chapter or topic hand-released to a batch (scheduled mode). */
export interface TopicRelease {
  /** `${batchId}::${subjectId}::${topicId ?? chapterId}` */
  id: string;
  batchId: string;
  subjectId: string;
  chapterId: string;
  /** Absent for a chapter-level row. */
  topicId?: string;
  open: boolean;
  /** Optional `YYYY-MM-DD` from which it opens by itself. */
  opensAt?: string;
}






export interface StoreData {
  schools: School[];
  departments: Department[];
  sections: Section[];
  semesters: Semester[];
  /** Per-campus dates and active flag for the shared terms. */
  campusTerms: CampusTerm[];
  /** Optional institute schedules that override their campus's dates/current term. */
  instituteTerms: InstituteTerm[];
  subjects: Subject[];
  users: AdminUser[];
  students: Student[];
  assessments: Assessment[];
  attempts: AssessmentAttempt[];
  learningProgress: LearningProgress[];
  materials: LearningMaterial[];
  practiceSets: PracticeSet[];
  chapters: Chapter[];
  topics: Topic[];
  cohorts: Cohort[];
  cohortActions: CohortAction[];
  libraryFolders: LibraryFolder[];
  libraryItems: LibraryItem[];
  cohortAssignments: CohortAssignment[];
  batches: Batch[];
  subjectBatchTeaching: SubjectBatchTeaching[];
  contentMaterials: ContentMaterial[];
  auditLog: AuditEntry[];
  institutions: Institution[];
  campuses: Campus[];
  programs: Program[];
  subjectMeta: SubjectMeta[];
  topicMeta: TopicMeta[];
  flashcards: FlashcardItem[];
  lessonBindings: LessonBinding[];
  opsPracticeSets: OpsPracticeSet[];
  opsAssessments: OpsAssessment[];
  questions: QuestionItem[];
  questionBuckets: QuestionBucket[];
  authoredLessons: AuthoredLesson[];
  assessmentSchedules: AssessmentSchedule[];
  tutorConfigs: TutorConfigRecord[];
  contentAccess: BatchContentAccess[];
  topicReleases: TopicRelease[];
  /** Stamp of the shipped demo dataset this snapshot was last reconciled with. */
  seedVersion?: number;
  /** Batch whose access rules the demo student experiences. */
  demoBatchId?: string;


  /** Institution each top-level record belongs to. Keyed by record id. */
  ownership: Record<string, string>;
}

/** One resolved row handed to `bulkImportStudents`. */
export interface BulkStudentRow {
  rollNo?: string;
  name: string;
  email: string;
  /** Resolved id wins; otherwise the name is matched/created by normalised key. */
  departmentId?: string;
  departmentName?: string;
  programId?: string;
  programName?: string;
  /** A student may be added to several batches at once. */
  batchId?: string;
  batchName?: string;
  batchIds?: string[];
  batchNames?: string[];
  /** Subject codes (e.g. "CS201") to enrol on top of the batch subjects. */
  subjectCodes?: string[];
}

export interface BulkImportOptions {
  /** Create departments/batches that don't exist yet. */
  createMissing: boolean;
  /** Update matched students instead of skipping them. */
  updateExisting: boolean;
  /** Written to the audit log once, on the final chunk. */
  auditLabel?: string;
}

export interface BulkImportOutcome {
  created: number;
  updated: number;
  skipped: number;
  departmentsCreated: number;
  batchesCreated: number;
}

/** Structural bulk setup (everything except students). Values are raw names —
 * the store resolves/creates them by normalised key so spelling variants of the
 * same department or batch can never fork into two records. */
export interface BulkSetupPayload {
  campuses?: { name: string; code?: string; city?: string; contactEmail?: string }[];
  terms?: {
    label: string; code?: string; campus?: string; campusCode?: string;
    school?: string; startDate?: string; endDate?: string; active?: string;
  }[];
  schools?: { name: string; code?: string; description?: string; dean?: string; campus?: string }[];
  departments?: { name: string; school?: string; hod?: string }[];
  programs?: {
    name: string; code: string; department: string; school?: string;
    degreeType?: string; durationYears?: string | number; totalCredits?: string | number;
  }[];
  batches?: { name: string; department: string; year?: string | number; program?: string; kind?: string; terms?: string; term?: string }[];
  subjects?: { code: string; name: string; department: string; semester?: string | number; facultyEmail?: string }[];
  faculty?: {
    name: string; email: string; role?: string; designation?: string; departments?: string;
    school?: string; campuses?: string; subjects?: string;
  }[];
  assignments?: { subjectCode: string; facultyEmail?: string; batch?: string }[];
}

export interface BulkSetupOutcome {
  created: Record<string, number>;
  updated: Record<string, number>;
  links: number;
}


interface StoreContextValue {
  data: StoreData;
  allData: StoreData;
  /** Everything belonging to the active partner, across all of its campuses. */
  partnerData: StoreData;
  institution: Institution;
  institutions: Institution[];
  activeInstitutionId: string;
  setActiveInstitutionId: (id: string) => void;
  /** Campuses of the active partner. */
  campuses: Campus[];
  /** Currently filtered campus; null means "All campuses". */
  activeCampusId: string | null;
  setActiveCampusId: (id: string | null) => void;
  saveInstitution: (input: Partial<Institution> & { id?: string; name: string }) => void;
  /** Removes a partner/organisation record (Super Admin). */
  deleteInstitution: (id: string) => void;
  /** Onboards a brand new partner university (empty tenant) and switches to it. */
  createInstitution: (input: Partial<Institution> & { name: string }) => string;
  saveProgram: (input: Partial<Program> & { id?: string; name: string; code: string; schoolId: string; departmentId: string; campusIds?: string[]; schoolIds?: string[]; departmentIds?: string[] }) => void;
  deleteProgram: (id: string) => void;
  saveSemester: (input: Partial<Semester> & { id?: string; label: string; code: string; startDate: string; endDate: string }) => void;
  deleteSemester: (id: string) => void;
  setCurrentTerm: (id: string) => void;
  /** Set (or clear) one campus's dates for a term. */
  saveCampusTerm: (input: { campusId: string; semesterId: string; startDate: string; endDate: string }) => void;
  removeCampusTerm: (campusId: string, semesterId: string) => void;
  /** Make a term the active one on one campus only. */
  setCampusCurrentTerm: (campusId: string, semesterId: string) => void;
  saveInstituteTerm: (input: { schoolId: string; semesterId: string; startDate: string; endDate: string }) => void;
  removeInstituteTerm: (schoolId: string, semesterId: string) => void;
  setInstituteCurrentTerm: (schoolId: string, semesterId: string) => void;
  saveSubjectMeta: (subjectId: string, patch: Partial<SubjectMeta>) => void;
  saveTopicMeta: (topicId: string, patch: Partial<TopicMeta>) => void;
  saveFlashcard: (input: Partial<FlashcardItem> & { id?: string; subjectId: string; question: string; options: string[]; correctIndex: number }) => void;
  deleteFlashcard: (id: string) => void;
  saveOpsPracticeSet: (input: Partial<OpsPracticeSet> & { id?: string; subjectId: string; title: string }) => boolean;
  deleteOpsPracticeSet: (id: string) => boolean;
  saveOpsAssessment: (input: Partial<OpsAssessment> & { id?: string; subjectId: string; title: string }) => boolean;
  deleteOpsAssessment: (id: string) => boolean;
  saveQuestion: (input: Partial<QuestionItem> & { id?: string; subjectId: string; stem: string }) => boolean;
  /** Patch a question's audio fields (no stem/text changes); optional audit detail. */
  updateQuestionTts: (id: string, patch: Partial<QuestionItem>, auditDetail?: string) => void;
  /** Deactivates the question (never removes it). */
  deleteQuestion: (id: string) => boolean;
  deleteQuestions: (ids: string[]) => boolean;
  /** Adds complete questions in one transaction (clone, Excel import). */
  addQuestions: (items: QuestionItem[], auditDetail: string, bucketId?: string) => boolean;
  /** Named question groups (buckets) inside a bank. */
  addQuestionBucket: (bucket: QuestionBucket) => boolean;
  /** Soft delete: the bucket is hidden, its questions stay in the bank. */
  deleteQuestionBucket: (id: string) => boolean;
  renameQuestionBucket: (id: string, name: string) => boolean;
  addToQuestionBucket: (bucketId: string, questionIds: string[]) => boolean;
  removeFromQuestionBucket: (bucketId: string, questionId: string) => boolean;
  /** Applies the same patch to many questions (bulk move). */
  patchQuestions: (ids: string[], patch: Partial<QuestionItem>, auditDetail: string) => boolean;
  setQuestionsPublished: (ids: string[], published: boolean) => boolean;
  importQuestions: (subjectId: string, items: Partial<QuestionItem>[], bank?: QuestionItem["bank"]) => number;
  saveAuthoredLesson: (input: { id?: string; subjectId: string; topicId: string; lesson: unknown; published?: boolean }) => void;
  deleteAuthoredLesson: (id: string) => void;
  saveAssessmentSchedule: (input: Partial<AssessmentSchedule> & { id?: string; assessmentId: string; batchId: string }) => void;
  deleteAssessmentSchedule: (id: string) => void;
  /** Resolved (defaults -> institution -> subject) AI Tutor config. */
  tutorConfig: (subjectId?: string) => TutorConfig;
  /** Raw stored patch for one scope, so editors can show inherited vs overridden. */
  tutorConfigPatch: (scope: TutorScope, scopeId: string) => Partial<TutorConfig>;
  saveTutorConfig: (scope: TutorScope, scopeId: string, patch: Partial<TutorConfig>) => void;
  resetTutorConfig: (scope: TutorScope, scopeId: string) => void;

  // ----- Batch content access -----
  /** Stored policy for a batch/subject pair, or undefined when never configured. */
  batchAccess: (batchId: string, subjectId: string) => BatchContentAccess | undefined;
  saveBatchAccess: (batchId: string, subjectId: string, patch: Partial<BatchContentAccess>) => void;
  setTopicRelease: (input: {
    batchId: string;
    subjectId: string;
    chapterId: string;
    topicId?: string;
    open: boolean;
    opensAt?: string;
  }) => void;
  /** Opens or closes every topic in a chapter at once. */
  setChapterRelease: (input: {
    batchId: string;
    subjectId: string;
    chapterId: string;
    topicIds: string[];
    open: boolean;
  }) => void;
  copyBatchAccess: (fromBatchId: string, subjectId: string, toBatchIds: string[]) => void;
  setDemoBatchId: (batchId: string | undefined) => void;

  setLessonBinding: (input: { subjectId: string; topicId: string; lessonKey: string; published: boolean }) => void;

  currentUser: AdminUser;
  setCurrentUserId: (id: string) => void;
  currentSemesterId: string;
  setCurrentSemesterId: (id: string) => void;

  updateSubject: (id: string, patch: Partial<Subject>) => void;
  updateAssignments: (userId: string, patch: Assignments) => void;
  createCohort: (input: { name: string; description?: string; studentIds: string[]; kind?: CohortKind; sectionId?: string; subjectId?: string }) => Cohort;
  renameCohort: (id: string, name: string) => void;
  addStudentsToCohort: (id: string, studentIds: string[]) => void;
  removeStudentFromCohort: (id: string, studentId: string) => void;
  deleteCohort: (id: string) => void;
  addCohortAction: (input: { cohortId: string; title: string; notes?: string; dueDate?: string }) => void;
  updateCohortAction: (id: string, patch: Partial<CohortAction>) => void;
  deleteCohortAction: (id: string) => void;
  createFolder: (input: { name: string; parentId: string | null }) => LibraryFolder;
  renameFolder: (id: string, name: string) => void;
  deleteFolder: (id: string) => void;
  createLibraryItem: (input: { name: string; kind: LibraryItemKind; folderId: string | null; url?: string; notes?: string }) => LibraryItem;
  deleteLibraryItem: (id: string) => void;
  assignToCohort: (cohortId: string, targetType: "folder" | "item", targetId: string) => void;
  unassignFromCohort: (assignmentId: string) => void;

  // Operations admin
  /** Wipe local persistence and reload the bundled demo dataset. */
  resetDemoData: () => void;
  saveSchool: (input: Partial<School> & { name: string; id?: string }) => void;
  deleteSchool: (id: string) => void;
  /** Create or update a campus of the active partner. `code` is stored with the partner prefix. */
  saveCampus: (input: { id?: string; name: string; code?: string; city?: string; contactEmail?: string }) => void;
  deleteCampus: (id: string) => void;
  /** Activate or deactivate a campus / institute. Deactivated ones show muted tags. */
  setCampusActive: (id: string, on: boolean) => void;
  setSchoolActive: (id: string, on: boolean) => void;
  saveDepartment: (input: Partial<Department> & { name: string; schoolId: string; id?: string }) => void;
  deleteDepartment: (id: string) => void;
  /** Promote/clear the head of a department (keeps the user's role in sync). */
  setDepartmentHod: (departmentId: string, userId: string | null) => void;
  /** Promote/clear the primary dean of an institute (keeps the user's role in sync). */
  setSchoolDean: (schoolId: string, userId: string | null) => void;
  /** Attach another dean to an institute. Institutes can have several deans. */
  addSchoolDean: (schoolId: string, userId: string) => void;
  /** Detach one dean from an institute (the person stays in the directory). */
  removeSchoolDean: (schoolId: string, userId: string) => void;
  /** Bulk upsert of the whole academic structure, resolved by normalised name. */
  bulkImportSetup: (payload: BulkSetupPayload, auditLabel?: string) => Promise<BulkSetupOutcome>;
  /** Bulk faculty/batch changes across many subjects at once. */
  bulkAssign: (
    edits: {
      subjectId: string;
      addFacultyIds?: string[];
      removeFacultyIds?: string[];
      addBatchIds?: string[];
      removeBatchIds?: string[];
    }[],
  ) => void;
  /** Replace the whole teaching team of a subject (keeps `facultyId` = first member). */
  setSubjectFaculty: (subjectId: string, facultyIds: string[]) => void;
  /** Set the explicit teachers of a subject within one batch; empty list clears the row. */
  setSubjectBatchFaculty: (subjectId: string, batchId: string, facultyIds: string[]) => void;
  saveFaculty: (input: Partial<AdminUser> & { name: string; email: string; role: Role; id?: string }) => void;
  deleteFaculty: (id: string) => void;
  saveSubject: (input: Partial<Subject> & { code: string; name: string; departmentId: string; id?: string; copyFromId?: string }) => void;
  deleteSubject: (id: string) => void;
  saveBatch: (input: Partial<Batch> & { name: string; year: number; departmentId: string; id?: string }) => void;
  deleteBatch: (id: string) => void;
  /** Copy a batch (students + subjects) into another term. Returns the new batch id. */
  rolloverBatch: (batchId: string, semesterId: string, name?: string) => string | null;
  saveStudent: (input: Partial<Student> & { name: string; email: string; departmentId: string; batchIds?: string[]; id?: string }) => void;
  deleteStudent: (id: string) => void;
  assignStudentsToBatch: (batchId: string, studentIds: string[]) => void;
  /** Chunk-friendly upsert used by the bulk import wizard. */
  bulkImportStudents: (rows: BulkStudentRow[], opts: BulkImportOptions) => Promise<BulkImportOutcome>;
  removeStudentFromBatch: (batchId: string, studentId: string) => void;
  setBatchSubject: (batchId: string, subjectId: string, enrolled: boolean) => void;
  saveChapter: (input: { id?: string; subjectId: string; name: string }) => void;
  deleteChapter: (id: string) => void;
  moveChapter: (id: string, dir: -1 | 1) => void;
  saveTopic: (input: { id?: string; chapterId: string; name: string }) => void;
  deleteTopic: (id: string) => void;
  saveMaterial: (input: Partial<ContentMaterial> & { subjectId: string; title: string; kind: ContentMaterialKind; id?: string }) => void;
  deleteMaterial: (id: string) => void;
}


function seedDefaultCohorts(): Cohort[] {
  const out: Cohort[] = [];
  const now = new Date().toISOString();
  let i = 1;
  for (const u of users) {
    if (u.role !== "faculty") continue;
    const subIds = u.assignments.subjectIds ?? [];
    for (const subId of subIds) {
      const sub = subjects.find((s) => s.id === subId);
      if (!sub) continue;
      const memberIds = students
        .filter((s) => s.enrolledSubjectIds.includes(subId))
        .map((s) => s.id);
      out.push({
        id: `coh_${i++}`,
        facultyId: u.id,
        name: `${sub.code} — ${sub.name}`,
        kind: "subject",
        subjectId: subId,
        studentIds: memberIds,
        createdAt: now,
      });
    }
    const sectionIds = new Set<string>();
    for (const stu of students) {
      if (stu.enrolledSubjectIds.some((id) => subIds.includes(id))) {
        sectionIds.add(stu.sectionId);
      }
    }
    for (const secId of sectionIds) {
      const sec = sections.find((s) => s.id === secId);
      if (!sec) continue;
      const memberIds = students
        .filter((s) => s.sectionId === secId && s.enrolledSubjectIds.some((id) => subIds.includes(id)))
        .map((s) => s.id);
      out.push({
        id: `coh_${i++}`,
        facultyId: u.id,
        name: `Section ${sec.name}`,
        kind: "section",
        sectionId: secId,
        studentIds: memberIds,
        createdAt: now,
      });
    }
  }
  return out;
}

const REMEDIAL_FACULTY = "u_fac1";
const REMEDIAL_COHORT_ID = "coh_remedial";
const remedialStudentIds = students
  .filter((s) => s.sectionId === "sec_cse_a" && s.enrolledSubjectIds.includes("sub_os"))
  .slice(0, 6)
  .map((s) => s.id);

const sampleCustomCohorts: Cohort[] = [
  {
    id: REMEDIAL_COHORT_ID,
    facultyId: REMEDIAL_FACULTY,
    name: "Remedial Class — Sem 5",
    description:
      "Students scoring below 50% across recent OS/DSA assessments. Weekly catch-up plan with focused practice and reassessment.",
    kind: "custom",
    studentIds: remedialStudentIds,
    createdAt: new Date(Date.now() - 5 * 86400000).toISOString(),
  },
];

const extraCohortSpecs: Array<{ facultyId: string; name: string; subjectIdHint?: string }> = [
  { facultyId: "u_fac2", name: "DBMS Lab Catch-up", subjectIdHint: "sub_dbms" },
  { facultyId: "u_fac2", name: "Algo Contest Prep", subjectIdHint: "sub_algo" },
  { facultyId: "u_fac5", name: "PF Beginners Bootcamp", subjectIdHint: "sub_cs_pf" },
  { facultyId: "u_fac6", name: "Networks Project Group", subjectIdHint: "sub_cs_net" },
  { facultyId: "u_fac7", name: "Web Dev Hackathon Squad", subjectIdHint: "sub_cs_web" },
  { facultyId: "u_fac8", name: "ML Reading Group", subjectIdHint: "sub_cs_ml" },
  { facultyId: "u_fac9", name: "Security CTF Team", subjectIdHint: "sub_cs_sec" },
  { facultyId: "u_fac10", name: "Graphics Studio", subjectIdHint: "sub_cs_gfx" },
];

let _extraCohortIdx = 100;
for (const spec of extraCohortSpecs) {
  const memberIds = students
    .filter((s) => spec.subjectIdHint ? s.enrolledSubjectIds.includes(spec.subjectIdHint) : false)
    .slice(0, 5 + Math.floor(r() * 6))
    .map((s) => s.id);
  sampleCustomCohorts.push({
    id: `coh_extra_${_extraCohortIdx++}`,
    facultyId: spec.facultyId,
    name: spec.name,
    description: undefined,
    kind: "custom",
    subjectId: spec.subjectIdHint,
    studentIds: memberIds,
    createdAt: new Date(Date.now() - (3 + Math.floor(r() * 20)) * 86400000).toISOString(),
  });
}

const day = 86400000;
const sampleCohortActions: CohortAction[] = [
  {
    id: "ca_remedial_1",
    cohortId: REMEDIAL_COHORT_ID,
    title: "Diagnostic quiz on weak topics",
    notes: "Short 15-min quiz covering Recursion, Graphs, Process Scheduling.",
    dueDate: new Date(Date.now() - 2 * day).toISOString(),
    status: "done",
    outcome: "Identified Recursion + Graphs as common gaps across the cohort.",
    createdAt: new Date(Date.now() - 5 * day).toISOString(),
  },
  {
    id: "ca_remedial_2",
    cohortId: REMEDIAL_COHORT_ID,
    title: "Run 2 remedial sessions on Recursion",
    notes: "Cover base cases, tracing, and 4 practice problems each session.",
    dueDate: new Date(Date.now() + 5 * day).toISOString(),
    status: "in_progress",
    createdAt: new Date(Date.now() - 3 * day).toISOString(),
  },
  {
    id: "ca_remedial_3",
    cohortId: REMEDIAL_COHORT_ID,
    title: "Reassess with mock test",
    notes: "Mirror midterm format. Pass threshold 50%.",
    dueDate: new Date(Date.now() + 14 * day).toISOString(),
    status: "planned",
    createdAt: new Date(Date.now() - 2 * day).toISOString(),
  },
];

const actionTitlesPool = [
  "Kickoff session & expectations",
  "Share curated reading list",
  "Weekly office-hours slot",
  "Practice problem set #1",
  "Practice problem set #2",
  "Peer-review checkpoint",
  "Mock evaluation",
  "Final showcase / demo",
];
const statusPool: CohortActionStatus[] = ["done", "done", "in_progress", "in_progress", "planned"];
let _extraActionIdx = 1;
for (const c of sampleCustomCohorts) {
  if (c.id === REMEDIAL_COHORT_ID) continue;
  const n = 2 + Math.floor(r() * 3);
  for (let i = 0; i < n; i++) {
    const title = actionTitlesPool[Math.floor(r() * actionTitlesPool.length)];
    const status = statusPool[Math.floor(r() * statusPool.length)];
    sampleCohortActions.push({
      id: `ca_extra_${_extraActionIdx++}`,
      cohortId: c.id,
      title,
      notes: undefined,
      dueDate: new Date(Date.now() + (Math.floor(r() * 20) - 5) * day).toISOString(),
      status,
      createdAt: new Date(Date.now() - (1 + Math.floor(r() * 10)) * day).toISOString(),
    });
  }
}

const FOLDER_DSA = "lf_dsa_rec";
const FOLDER_OS = "lf_os_sched";
const FOLDER_POSTERS = "lf_posters";
const sampleLibraryFolders: LibraryFolder[] = [
  { id: FOLDER_DSA, facultyId: REMEDIAL_FACULTY, parentId: null, name: "DSA — Recursion fundamentals", createdAt: new Date(Date.now() - 10 * day).toISOString() },
  { id: FOLDER_OS, facultyId: REMEDIAL_FACULTY, parentId: null, name: "OS — Process scheduling", createdAt: new Date(Date.now() - 9 * day).toISOString() },
  { id: FOLDER_POSTERS, facultyId: REMEDIAL_FACULTY, parentId: null, name: "Posters & quick refs", createdAt: new Date(Date.now() - 8 * day).toISOString() },
];

const ITEM_REC_NOTES = "li_rec_notes";
const ITEM_BIGO_POSTER = "li_bigo_poster";
const sampleLibraryItems: LibraryItem[] = [
  { id: ITEM_REC_NOTES, facultyId: REMEDIAL_FACULTY, folderId: FOLDER_DSA, name: "Recursion notes", kind: "pdf", url: "https://example.com/recursion-notes.pdf", notes: "Class notes covering base cases and tracing.", createdAt: new Date(Date.now() - 9 * day).toISOString() },
  { id: "li_rec_video", facultyId: REMEDIAL_FACULTY, folderId: FOLDER_DSA, name: "Recursion crash course", kind: "video", url: "https://youtu.be/example-recursion", createdAt: new Date(Date.now() - 9 * day).toISOString() },
  { id: "li_backtrack_ppt", facultyId: REMEDIAL_FACULTY, folderId: FOLDER_DSA, name: "Backtracking slides", kind: "ppt", url: "https://example.com/backtracking.pptx", createdAt: new Date(Date.now() - 8 * day).toISOString() },
  { id: "li_sched_pdf", facultyId: REMEDIAL_FACULTY, folderId: FOLDER_OS, name: "Scheduling algorithms cheatsheet", kind: "pdf", url: "https://example.com/scheduling.pdf", createdAt: new Date(Date.now() - 8 * day).toISOString() },
  { id: "li_rr_video", facultyId: REMEDIAL_FACULTY, folderId: FOLDER_OS, name: "Round Robin walkthrough", kind: "video", url: "https://youtu.be/example-rr", createdAt: new Date(Date.now() - 7 * day).toISOString() },
  { id: ITEM_BIGO_POSTER, facultyId: REMEDIAL_FACULTY, folderId: FOLDER_POSTERS, name: "Big-O cheatsheet poster", kind: "image", url: "https://example.com/big-o-poster.png", createdAt: new Date(Date.now() - 7 * day).toISOString() },
  { id: "li_rec_voice", facultyId: REMEDIAL_FACULTY, folderId: FOLDER_POSTERS, name: "Tips on tackling recursion", kind: "voice", url: "https://example.com/voice-recursion.m4a", createdAt: new Date(Date.now() - 6 * day).toISOString() },
  { id: "li_leetcode_list", facultyId: REMEDIAL_FACULTY, folderId: null, name: "Recommended LeetCode list", kind: "link", url: "https://leetcode.com/list/example", notes: "Curated 25 problems for the cohort.", createdAt: new Date(Date.now() - 5 * day).toISOString() },
];

const sampleCohortAssignments: CohortAssignment[] = [
  { id: "asgn_remedial_folder_dsa", cohortId: REMEDIAL_COHORT_ID, targetType: "folder", targetId: FOLDER_DSA, assignedAt: new Date(Date.now() - 4 * day).toISOString() },
  { id: "asgn_remedial_poster", cohortId: REMEDIAL_COHORT_ID, targetType: "item", targetId: ITEM_BIGO_POSTER, assignedAt: new Date(Date.now() - 3 * day).toISOString() },
];

// ----- Operations seeds -----
const CURRENT_SEM_ID = "sem_2025_odd";
const PREVIOUS_SEM_ID = "sem_2025_even";

const seedBatches: Batch[] = sections.flatMap((sec, i) => {
  const secStudents = students.filter((s) => s.sectionId === sec.id);
  const subjectIds = [...new Set(secStudents.flatMap((s) => s.enrolledSubjectIds))];
  const current: Batch = {
    id: `batch_${sec.id}`,
    name: `${sec.name} — ${2025 - (i % 3)} intake`,
    year: 2025 - (i % 3),
    departmentId: sec.departmentId,
    sectionId: sec.id,
    studentIds: secStudents.map((s) => s.id),
    subjectIds,
    semesterId: CURRENT_SEM_ID,
  };
  // The first two sections also carry last term's batch so past-term views have data.
  if (i > 1) return [current];
  return [
    current,
    {
      ...current,
      id: `batch_${sec.id}_prev`,
      name: `${sec.name} — Jan–May 2025`,
      semesterId: PREVIOUS_SEM_ID,
    },
  ];
});

const seedContentMaterials: ContentMaterial[] = chapters.flatMap((ch, i) => {
  const chTopics = topics.filter((t) => t.chapterId === ch.id);
  const out: ContentMaterial[] = [
    {
      id: `cm_${ch.id}_notes`,
      subjectId: ch.subjectId,
      chapterId: ch.id,
      title: `${ch.name} — Chapter notes`,
      kind: "pdf",
      url: "/materials/data-vs-information.pdf",
      published: true,
      updatedAt: new Date(Date.now() - (i % 20) * day).toISOString(),
    },
  ];
  if (chTopics[0]) {
    out.push({
      id: `cm_${chTopics[0].id}_video`,
      subjectId: ch.subjectId,
      chapterId: ch.id,
      topicId: chTopics[0].id,
      title: `${chTopics[0].name} — Walkthrough video`,
      kind: "video",
      url: "https://example.com/lesson.mp4",
      published: i % 4 !== 0,
      updatedAt: new Date(Date.now() - (i % 12) * day).toISOString(),
    });
  }
  return out;
});

const seedAuditLog: AuditEntry[] = [
  { id: "au_1", at: new Date(Date.now() - 2 * day).toISOString(), actor: "Operations Admin", action: "create", entity: "Batch", detail: "Created batch CSE-A — 2025 intake" },
  { id: "au_2", at: new Date(Date.now() - 1 * day).toISOString(), actor: "Operations Admin", action: "assign", entity: "Subject", detail: "Assigned Dr. Asha Rao to CS201 Data Structures" },
  { id: "au_3", at: new Date(Date.now() - 6 * 3600000).toISOString(), actor: "Operations Admin", action: "update", entity: "Chapter", detail: "Published chapter notes for Trees" },
];

// ----- Tenant seeds -----
export const PARTNER_INSTITUTION_ID = "inst_partner";
export const NEW_INSTITUTION_ID = "inst_new";

/**
 * Bump whenever shipped demo records gain fields or new built-ins (partner
 * codes, campuses, designations…). Saved browsers reconcile instead of
 * keeping a stale copy — user-created records are never touched.
 */
const SEED_VERSION = 3;

const seedInstitutions: Institution[] = [
  {
    id: PARTNER_INSTITUTION_ID,
    name: "KLU University",
    shortName: "KLU",
    code: "KLU",
    logoText: "KLU",
    brandAccent: "#7c5cff",
    contactEmail: "ops@partner.edu",
    website: "https://partner.edu",
    gradingScheme: "percentage",
    passMark: 40,
    ragRed: 50,
    ragGreen: 75,
    weakTopicThreshold: 45,
    isDemo: true,
  },
  {
    id: NEW_INSTITUTION_ID,
    name: "SRM University",
    shortName: "SRM",
    code: "SRM",
    logoText: "SRM",
    brandAccent: "#3b82f6",
    contactEmail: "",
    website: "",
    gradingScheme: "percentage",
    passMark: 40,
    ragRed: 50,
    ragGreen: 75,
    weakTopicThreshold: 45,
  },
];

const seedCampuses: Campus[] = [
  {
    id: "cam_klu_main",
    institutionId: PARTNER_INSTITUTION_ID,
    name: "Main Campus",
    code: "KLU-MAIN",
    city: "Vijayawada",
    contactEmail: "campus@partner.edu",
  },
  {
    id: "cam_srm_main",
    institutionId: NEW_INSTITUTION_ID,
    name: "Main Campus",
    code: "SRM-MAIN",
  },
];

/** Every seeded campus starts on the shared calendar; campuses can diverge later. */
const seedCampusTerms: CampusTerm[] = seedCampuses.flatMap((c) =>
  semesters.map((s) => ({
    id: `ct_${c.id}_${s.id}`,
    campusId: c.id,
    semesterId: s.id,
    startDate: s.startDate,
    endDate: s.endDate,
    isCurrent: s.isCurrent,
  })),
);
const seedInstituteTerms: InstituteTerm[] = [];

const seedPrograms: Program[] = [
  { id: "prog_btech_cse", institutionId: PARTNER_INSTITUTION_ID, name: "B.Tech — Computer Science & Engineering", code: "BT-CSE", degreeType: "UG", schoolId: "sch_eng", departmentId: "dep_cse", durationYears: 4, totalCredits: 160 },
  { id: "prog_btech_ece", institutionId: PARTNER_INSTITUTION_ID, name: "B.Tech — Electronics & Communication", code: "BT-ECE", degreeType: "UG", schoolId: "sch_eng", departmentId: "dep_ece", durationYears: 4, totalCredits: 158 },
  { id: "prog_msc_math", institutionId: PARTNER_INSTITUTION_ID, name: "M.Sc — Mathematics", code: "MSC-MA", degreeType: "PG", schoolId: "sch_sci", departmentId: "dep_math", durationYears: 2, totalCredits: 80 },
];

const defaultBloomTargets: Record<BloomAxisKey, number> = {
  remember: 80, understand: 70, apply: 80, analyze: 65, evaluate: 60,
};

/** Ops subject -> Academic Agent subject id. This is what keeps the two modules in sync. */
const ACADEMIC_LINKS: Record<string, string> = {
  sub_dbms: "dbms",
  sub_os: "os",
  sub_cs_net: "cn",
  sub_cs_se: "se",
  sub_cs_toc: "toc",
  sub_cs_ai: "ai",
};

const seedSubjectMeta: SubjectMeta[] = subjects.map((s) => ({
  subjectId: s.id,
  credits: s.semester <= 2 ? 3 : 4,
  type: "core",
  description: `${s.name} — syllabus configured from the Operations Admin portal.`,
  outcomes: [],
  bloomTargets: { ...defaultBloomTargets },
  academicSubjectId: ACADEMIC_LINKS[s.id],
}));

const seedTopicMeta: TopicMeta[] = topics.map((t, i) => ({
  topicId: t.id,
  difficulty: i % 3 === 0 ? "easy" : i % 3 === 1 ? "medium" : "hard",
  bloomLevel: (["remember", "understand", "apply", "analyze", "evaluate"] as BloomAxisKey[])[i % 5],
  estimatedMinutes: 20 + (i % 4) * 10,
  published: true,
  assessed: i % 2 === 0,
}));

// ----- DBMS demo subject: fully authored content -----
/** Resolve generated chapter/topic ids by name so seeds survive curriculum edits. */
const dbmsChapterId = (name: string) =>
  chapters.find((c) => c.subjectId === "sub_dbms" && c.name === name)?.id ?? "";
const dbmsTopicId = (chapterName: string, topicName: string) => {
  const cid = dbmsChapterId(chapterName);
  return topics.find((t) => t.chapterId === cid && t.name === topicName)?.id ?? "";
};

/** The three authored interactive lessons that ship with the Academic Agent. */
const seedLessonBindings: LessonBinding[] = [
  { id: "lb_dbms_1", subjectId: "sub_dbms", topicId: dbmsTopicId("Foundations", "Data vs Information"), lessonKey: "dbms::dbms-c0-t0", published: true },
  { id: "lb_dbms_2", subjectId: "sub_dbms", topicId: dbmsTopicId("Foundations", "DBMS vs File Systems"), lessonKey: "dbms::dbms-c0-t1", published: true },
  { id: "lb_dbms_3", subjectId: "sub_dbms", topicId: dbmsTopicId("Foundations", "DBMS Architecture"), lessonKey: "dbms::dbms-c0-t2", published: true },
].filter((b) => b.topicId);

const seedFlashcards: FlashcardItem[] = [
  {
    id: "fc_dbms_1",
    subjectId: "sub_dbms",
    topicId: dbmsTopicId("Foundations", "Data vs Information"),
    question: "Which statement best separates data from information?",
    options: [
      "Data is processed; information is raw",
      "Data is raw facts; information is data placed in context to answer a question",
      "They are the same thing stored differently",
      "Information is always numeric",
    ],
    correctIndex: 1,
    explanation: "Information is data that has been given context so it answers a question.",
    published: true,
  },
  {
    id: "fc_dbms_2",
    subjectId: "sub_dbms",
    topicId: dbmsTopicId("Foundations", "DBMS vs File Systems"),
    question: "Which problem does a DBMS solve that a plain file system does not?",
    options: [
      "Storing bytes on disk",
      "Enforcing constraints and preventing inconsistent duplicate records",
      "Naming files",
      "Compressing data",
    ],
    correctIndex: 1,
    explanation: "A DBMS enforces integrity constraints centrally; file systems store bytes only.",
    published: true,
  },
  {
    id: "fc_dbms_3",
    subjectId: "sub_dbms",
    topicId: dbmsTopicId("Foundations", "DBMS Architecture"),
    question: "In the three-schema architecture, which level describes what a specific user sees?",
    options: ["Internal level", "Conceptual level", "External level", "Physical level"],
    correctIndex: 2,
    explanation: "The external (view) level exposes a tailored slice of the conceptual schema per user.",
    published: true,
  },
  {
    id: "fc_dbms_4",
    subjectId: "sub_dbms",
    topicId: dbmsTopicId("Foundations", "DBMS Architecture"),
    question: "Logical data independence means…",
    options: [
      "Changing storage structures without touching the conceptual schema",
      "Changing the conceptual schema without rewriting user views",
      "Storing data on multiple disks",
      "Encrypting the data files",
    ],
    correctIndex: 1,
    explanation: "Logical independence insulates external views from conceptual schema changes; physical independence insulates the conceptual schema from storage changes.",
    published: true,
  },
  {
    id: "fc_dbms_5",
    subjectId: "sub_dbms",
    topicId: dbmsTopicId("Relational Model", "Keys"),
    question: "A candidate key that has been chosen to identify rows is called…",
    options: ["Foreign key", "Primary key", "Super key", "Composite key"],
    correctIndex: 1,
    explanation: "Every primary key is a candidate key; the designer picks one candidate key as primary.",
    published: true,
  },
  {
    id: "fc_dbms_6",
    subjectId: "sub_dbms",
    topicId: dbmsTopicId("Relational Model", "Joins"),
    question: "A LEFT OUTER JOIN keeps…",
    options: [
      "Only matching rows",
      "All rows from the left table, with NULLs where no match exists",
      "All rows from the right table",
      "Rows that match in neither table",
    ],
    correctIndex: 1,
    explanation: "Unmatched left rows are preserved and padded with NULLs.",
    published: true,
  },
  {
    id: "fc_dbms_7",
    subjectId: "sub_dbms",
    topicId: dbmsTopicId("SQL Basics", "Aggregates & GROUP BY"),
    question: "Which clause filters rows AFTER aggregation?",
    options: ["WHERE", "HAVING", "ORDER BY", "LIMIT"],
    correctIndex: 1,
    explanation: "WHERE filters input rows; HAVING filters grouped results.",
    published: true,
  },
  {
    id: "fc_dbms_8",
    subjectId: "sub_dbms",
    topicId: dbmsTopicId("Normalization", "1NF–3NF"),
    question: "A table is in 2NF when it is in 1NF and…",
    options: [
      "Has no transitive dependencies",
      "Has no partial dependency on part of a composite key",
      "Has a single column primary key",
      "Contains no NULLs",
    ],
    correctIndex: 1,
    explanation: "2NF removes partial dependencies; 3NF removes transitive dependencies.",
    published: true,
  },
  {
    id: "fc_dbms_9",
    subjectId: "sub_dbms",
    topicId: dbmsTopicId("Transactions", "ACID"),
    question: "Durability guarantees that…",
    options: [
      "Transactions never deadlock",
      "Committed changes survive a crash",
      "Reads always see the newest data",
      "Every transaction runs alone",
    ],
    correctIndex: 1,
    explanation: "Once committed, the effects are persisted (usually via the write-ahead log).",
    published: true,
  },
  {
    id: "fc_dbms_10",
    subjectId: "sub_dbms",
    topicId: dbmsTopicId("Indexing", "B-Trees"),
    question: "Which query benefits LEAST from a B-tree index on `email`?",
    options: [
      "WHERE email = 'a@b.com'",
      "WHERE email LIKE 'a%'",
      "WHERE email LIKE '%gmail.com'",
      "ORDER BY email",
    ],
    correctIndex: 2,
    explanation: "A leading wildcard prevents the index from narrowing the search range.",
    published: true,
  },
];

/** Question bank for the demo DBMS subject, spread across every chapter. */
const seedQuestions: QuestionItem[] = (() => {
  const base = {
    subjectId: "sub_dbms",
    marks: 1,
    published: true,
  };
  const mk = (
    n: number,
    chapter: string,
    topic: string,
    stem: string,
    options: string[],
    correctIndexes: number[],
    explanation: string,
    bloomLevel: BloomAxisKey,
    difficulty: "easy" | "medium" | "hard",
    type: QuestionType = "mcq",
    tags: string[] = [],
  ): QuestionItem => ({
    ...base,
    id: `qb_dbms_${n}`,
    chapterId: dbmsChapterId(chapter),
    topicId: dbmsTopicId(chapter, topic),
    type,
    stem,
    options,
    correctIndexes,
    explanation,
    bloomLevel,
    difficulty,
    tags,
  });

  return [
    // Foundations
    mk(1, "Foundations", "Data vs Information", "Which of these is information rather than data?", ["42", "'2025-08-01'", "'Average marks in CS307 this term: 71'", "'Vatsav'"], [2], "Information answers a question; the other options are isolated facts.", "understand", "easy", "mcq", ["foundations"]),
    mk(2, "Foundations", "Data vs Information", "Raw facts become information when context and processing are applied.", ["True", "False"], [0], "Context plus processing turns data into something that answers a question.", "remember", "easy", "truefalse", ["foundations"]),
    mk(3, "Foundations", "DBMS vs File Systems", "Which problems does a DBMS address that flat files do not? (select all)", ["Uncontrolled redundancy", "Concurrent access control", "Storing bytes on disk", "Integrity constraints"], [0, 1, 3], "File systems only store bytes; a DBMS adds redundancy control, concurrency and integrity.", "analyze", "medium", "multi", ["foundations"]),
    mk(4, "Foundations", "DBMS Architecture", "Which level of the three-schema architecture describes physical storage?", ["External", "Conceptual", "Internal", "View"], [2], "The internal level defines file organisation, indexes and access paths.", "remember", "easy", "mcq", ["architecture"]),
    mk(5, "Foundations", "DBMS Architecture", "Adding an index changes only which level?", ["External", "Conceptual", "Internal", "All three"], [2], "Indexes are a physical/internal concern — this is physical data independence.", "apply", "medium", "mcq", ["architecture"]),

    // Relational model
    mk(6, "Relational Model", "Keys", "Which key uniquely identifies each row in a relation?", ["Primary key", "Foreign key", "Candidate index", "Cursor"], [0], "A primary key is the chosen candidate key that uniquely identifies every tuple.", "remember", "easy"),
    mk(7, "Relational Model", "Keys", "A foreign key must reference…", ["Any column", "A primary or unique key in the referenced relation", "An indexed column", "A NOT NULL column"], [1], "Referential integrity requires the target to be uniquely identifying.", "understand", "medium"),
    mk(8, "Relational Model", "Joins", "An INNER JOIN between two tables returns…", ["Only rows with matching keys in both tables", "All rows from the left table", "All rows from both tables", "Rows with no match in either table"], [0], "INNER JOIN keeps only matching pairs; outer joins preserve unmatched rows.", "understand", "medium"),
    mk(9, "Relational Model", "Relational Algebra", "Selecting a subset of columns in relational algebra is called projection.", ["True", "False"], [0], "Projection (π) picks columns; selection (σ) picks rows.", "understand", "easy", "truefalse"),
    mk(10, "Relational Model", "Relational Algebra", "σ(age > 20)(Students) corresponds to which SQL clause?", ["SELECT list", "WHERE", "GROUP BY", "ORDER BY"], [1], "Selection filters rows, which is what WHERE does.", "apply", "medium"),

    // SQL basics
    mk(11, "SQL Basics", "SELECT & WHERE", "Which query returns students older than 20, newest first?", ["SELECT * FROM students WHERE age > 20 ORDER BY joined DESC", "SELECT * FROM students ORDER BY age > 20", "SELECT age > 20 FROM students", "SELECT * FROM students HAVING age > 20"], [0], "WHERE filters rows; ORDER BY … DESC sorts them.", "apply", "easy", "mcq", ["sql"]),
    mk(12, "SQL Basics", "ORDER BY & LIMIT", "LIMIT 5 without ORDER BY guarantees the five smallest rows.", ["True", "False"], [1], "Without ORDER BY the row order is unspecified, so LIMIT returns an arbitrary five.", "understand", "medium", "truefalse", ["sql"]),
    mk(13, "SQL Basics", "Aggregates & GROUP BY", "Which clause filters groups after aggregation?", ["WHERE", "HAVING", "ON", "LIMIT"], [1], "HAVING applies to aggregated results; WHERE applies before grouping.", "understand", "medium", "mcq", ["sql"]),
    mk(14, "SQL Basics", "Aggregates & GROUP BY", "COUNT(column) and COUNT(*) differ because…", ["COUNT(*) is faster", "COUNT(column) skips NULLs", "COUNT(*) skips duplicates", "They are identical"], [1], "COUNT(column) counts non-NULL values only.", "analyze", "hard", "mcq", ["sql"]),
    mk(15, "SQL Basics", "Joins in SQL", "To list every subject even when no student enrolled, use…", ["INNER JOIN", "LEFT JOIN from subjects", "RIGHT JOIN from students", "CROSS JOIN"], [1], "A LEFT JOIN keeps all rows from the left (subjects) table.", "apply", "medium", "mcq", ["sql"]),

    // Normalization
    mk(16, "Normalization", "1NF–3NF", "Which normal form removes transitive dependencies?", ["1NF", "2NF", "3NF", "BCNF"], [2], "3NF removes non-key attributes depending on other non-key attributes.", "remember", "medium"),
    mk(17, "Normalization", "BCNF", "Every BCNF relation is also in 3NF.", ["True", "False"], [0], "BCNF is strictly stronger than 3NF.", "understand", "medium", "truefalse"),
    mk(18, "Normalization", "Denormalization", "A common reason to denormalize is…", ["Reduce storage", "Avoid expensive joins on read-heavy workloads", "Improve integrity", "Simplify updates"], [1], "Denormalization trades write complexity and redundancy for faster reads.", "evaluate", "hard"),

    // Transactions & indexing
    mk(19, "Transactions", "Isolation Levels", "Which anomaly does READ COMMITTED still allow?", ["Dirty read", "Non-repeatable read", "Lost update on commit", "Nothing"], [1], "READ COMMITTED prevents dirty reads but not non-repeatable reads.", "analyze", "hard"),
    mk(20, "Transactions", "ACID", "Atomicity means a transaction…", ["Runs quickly", "Either fully completes or leaves no trace", "Is isolated from others", "Survives crashes"], [1], "Atomicity is all-or-nothing; durability covers crash survival.", "remember", "easy"),
    mk(21, "Indexing", "Query Plans", "A sequential scan on a large table usually indicates…", ["A perfect index", "No usable index for the predicate", "A deadlock", "A NULL value"], [1], "The planner falls back to a full scan when no index narrows the predicate.", "analyze", "hard"),
    mk(22, "Indexing", "Hash Indexes", "Hash indexes are unsuitable for range queries.", ["True", "False"], [0], "Hashing destroys ordering, so ranges cannot be answered from the index.", "understand", "medium", "truefalse"),
  ];
})();

/**
 * Multimedia attached to the seeded DBMS bank so configured practice sets show
 * image / video / YouTube stems and image answer options, not only text.
 */
const SEED_QUESTION_MEDIA: Record<
  string,
  { media?: QuestionMedia; optionMedia?: (string | null)[] }
> = {
  qb_dbms_1: {
    media: {
      kind: "image",
      url: "/materials/information-chart.svg",
      caption: "Summarised term averages",
    },
  },
  qb_dbms_2: {
    media: {
      kind: "youtube",
      url: "https://www.youtube.com/watch?v=wR0jg0eQsZA",
      caption: "What is a database? (explainer)",
    },
  },
  qb_dbms_3: {
    media: {
      kind: "image",
      url: "/materials/normal-forms.svg",
      caption: "STUDENT_SUBJECTS table with a packed cell",
    },
  },
  qb_dbms_4: {
    media: {
      kind: "image",
      url: "/materials/er-diagram.svg",
      caption: "Schema fragment",
    },
  },
  qb_dbms_5: {
    media: {
      kind: "video",
      url: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
      caption: "Short walkthrough clip",
    },
  },
  qb_dbms_8: {
    optionMedia: [
      "/materials/join-inner.svg",
      "/materials/join-left.svg",
      "/materials/join-full.svg",
      "/materials/join-outer-only.svg",
    ],
  },
};

for (const q of seedQuestions) {
  const extra = SEED_QUESTION_MEDIA[q.id];
  if (extra) Object.assign(q, extra);
}

/**
 * Viva voce bank — spoken, avatar-led questions that live in the assessment
 * bank and are pulled only by viva assessments (regular assessments exclude
 * them). Seeded so a configured viva assessment is playable out of the box.
 */
const mkViva = (
  n: number,
  chapter: string,
  topic: string,
  stem: string,
  rubricPoints: string[],
  modelAnswer: string,
  bloomLevel: BloomAxisKey,
  difficulty: "easy" | "medium" | "hard",
  marks: number,
  maxRecordSeconds = 120,
): QuestionItem => ({
  id: `qb_viva_dbms_${n}`,
  subjectId: "sub_dbms",
  bank: "assessment",
  viva: true,
  type: "voice",
  stem,
  options: [],
  correctIndexes: [0],
  explanation: modelAnswer,
  answerText: modelAnswer,
  rubricPoints,
  bloomLevel,
  difficulty,
  marks,
  tags: ["viva"],
  published: true,
  maxRecordSeconds,
  chapterId: dbmsChapterId(chapter),
  topicId: dbmsTopicId(chapter, topic),
});

const seedVivaQuestions: QuestionItem[] = [
  mkViva(
    1,
    "Foundations",
    "Data vs Information",
    "Explain the difference between data and information in your own words. Give one example of each.",
    [
      "Clearly distinguishes data as raw facts from information as processed, meaningful output",
      "Gives a concrete example of data",
      "Gives a concrete example of information that answers a question",
      "Notes that context or processing is what turns one into the other",
    ],
    "Data is raw, unprocessed fact — like the number 42. Information is data given context and meaning, like 'Average marks in CS307 this term: 71', which answers a question someone can act on.",
    "understand",
    "easy",
    5,
  ),
  mkViva(
    2,
    "Foundations",
    "DBMS vs File Systems",
    "Why might an application use a database management system instead of plain files? Walk me through your reasoning.",
    [
      "Names at least two problems files do not solve well (redundancy, concurrency, integrity)",
      "Explains how a DBMS addresses each problem named",
      "Mentions controlled access or integrity constraints",
      "Closes with a reasoned judgement, not just a list",
    ],
    "A DBMS adds controlled redundancy, concurrency control and integrity constraints that flat files leave to the application. So when many users must read and write shared data reliably, a DBMS is the safer choice; for a single, throwaway file it may be overkill.",
    "evaluate",
    "hard",
    6,
  ),
  mkViva(
    3,
    "Relational Model",
    "Keys",
    "What is a primary key, and can a relation have more than one candidate key? Explain how you would choose.",
    [
      "Defines a primary key as the chosen candidate key that uniquely identifies every row",
      "Confirms a relation can have several candidate keys",
      "Explains the selection criteria (stability, simplicity, minimality)",
      "Mentions that the chosen key must be unique and not null",
    ],
    "A primary key is the candidate key we pick to identify rows uniquely. A relation can have several candidate keys; we choose the one that is stable, short and never null — for instance a student id over a name.",
    "understand",
    "medium",
    5,
  ),
  mkViva(
    4,
    "Transactions",
    "ACID",
    "Describe a transaction and what the ACID properties guarantee you. Use a bank transfer as your example.",
    [
      "Defines a transaction as a unit of work that is all-or-nothing",
      "Explains Atomicity with all-or-nothing on the transfer",
      "Explains Isolation and Durability in the example",
      "Mentions Consistency keeping the books balanced",
    ],
    "A transaction is a unit of work that either fully commits or leaves no trace. In a bank transfer, atomicity means both accounts update together; isolation hides the in-between state; durability keeps the result after a crash; and consistency keeps the total money balanced.",
    "apply",
    "medium",
    6,
  ),
  mkViva(
    5,
    "Normalization",
    "Denormalization",
    "Why might you normalise a schema, and when would denormalisation be the better call?",
    [
      "Explains normalisation reduces redundancy and update anomalies",
      "Names a trade-off such as more joins or slower reads",
      "States when denormalisation helps (read-heavy workloads, reporting)",
      "Closes with a reasoned judgement on the trade-off",
    ],
    "Normalisation removes redundancy and update anomalies but can add expensive joins on reads. For a read-heavy reporting workload, denormalising a few hot tables trades some write complexity for faster queries.",
    "evaluate",
    "hard",
    6,
  ),
  mkViva(
    6,
    "SQL Basics",
    "Joins in SQL",
    "Explain how an INNER JOIN differs from a LEFT JOIN, with a short example.",
    [
      "Defines INNER JOIN as keeping only matching rows in both tables",
      "Defines LEFT JOIN as keeping all left rows, filling NULLs where there is no match",
      "Gives a concrete example of each",
      "Notes when LEFT JOIN is the right choice",
    ],
    "INNER JOIN keeps only rows that match in both tables. A LEFT JOIN keeps every row from the left table and fills NULL where there is no match — useful, for instance, to list every subject even when no student has enrolled in it.",
    "understand",
    "medium",
    5,
  ),
];

seedQuestions.push(...seedVivaQuestions);

/**
 * Assessment bank for the demo DBMS subject (Foundations chapter). Kept
 * separate from the practice bank and deliberately spread across every answer
 * format and every media kind, so a configured assessment can demonstrate the
 * full range of question styles the product supports.
 */
const mkAs = (
  n: number,
  topic: string,
  q: Partial<QuestionItem> & { type: QuestionType; stem: string },
): QuestionItem => ({
  id: `qb_as_dbms_${n}`,
  subjectId: "sub_dbms",
  bank: "assessment",
  chapterId: dbmsChapterId("Foundations"),
  topicId: dbmsTopicId("Foundations", topic),
  options: [],
  correctIndexes: [0],
  explanation: "",
  bloomLevel: "understand",
  difficulty: "medium",
  marks: 1,
  tags: ["foundations"],
  published: true,
  ...q,
});

const seedAssessmentQuestions: QuestionItem[] = [
  mkAs(1, "Data vs Information", {
    type: "mcq",
    stem: "Look at the chart. Which of these is information rather than data?",
    media: {
      kind: "image",
      url: "/materials/information-chart.svg",
      caption: "Summarised term averages",
    },
    options: [
      "42",
      "'2025-08-01'",
      "'Average marks in CS307 this term: 71'",
      "'Vatsav'",
    ],
    correctIndexes: [2],
    explanation: "Information answers a question; the others are isolated facts.",
    bloomLevel: "understand",
    difficulty: "easy",
    marks: 1,
  }),
  mkAs(2, "DBMS Architecture", {
    type: "multi",
    stem: "Study the schema fragment, then select every statement that is true.",
    media: {
      kind: "image",
      url: "/materials/er-diagram.svg",
      caption: "Schema fragment — Foundations",
    },
    options: [
      "Entities are connected by clearly named relationships",
      "Attributes hang off the entity they describe",
      "The diagram fixes the physical storage layout",
      "Relationship names are optional and can be dropped",
    ],
    correctIndexes: [0, 1],
    explanation:
      "A conceptual diagram names entities, attributes and relationships; it says nothing about physical storage.",
    bloomLevel: "analyze",
    difficulty: "medium",
    marks: 2,
  }),
  mkAs(3, "DBMS vs File Systems", {
    type: "mcq",
    stem: "Watch the clip, then answer: what should you check first before replacing flat files with a database?",
    media: {
      kind: "video",
      url: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
      caption: "Short walkthrough clip",
    },
    options: [
      "Whether the data is shared and updated by more than one user",
      "The colour scheme of the diagram",
      "How long the clip runs",
      "The font used in the slides",
    ],
    correctIndexes: [0],
    explanation:
      "A DBMS earns its cost once data is shared and concurrently updated; a single throwaway file does not need one.",
    bloomLevel: "apply",
    difficulty: "medium",
    marks: 1,
  }),
  mkAs(4, "Data vs Information", {
    type: "mcq",
    stem: "Listen to the clip and answer: which factor turns the readings described into usable information?",
    media: {
      kind: "audio",
      url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3",
      caption: "Audio clip — data, context and meaning",
    },
    options: [
      "Comparing them against a context someone can act on",
      "Storing them in a larger table",
      "Sorting them alphabetically",
      "Backing them up nightly",
    ],
    correctIndexes: [0],
    explanation:
      "Raw readings become information only once they are placed against a threshold, a trend or a decision.",
    bloomLevel: "understand",
    difficulty: "medium",
    marks: 1,
  }),
  mkAs(5, "Data vs Information", {
    type: "truefalse",
    stem: "Raw facts become information when context and processing are applied.",
    options: ["True", "False"],
    correctIndexes: [0],
    explanation: "Context plus processing turns data into something that answers a question.",
    bloomLevel: "remember",
    difficulty: "easy",
    marks: 1,
  }),
  mkAs(6, "DBMS vs File Systems", {
    type: "short",
    stem: "In two or three sentences, explain why uncontrolled redundancy is a problem when data lives in separate files.",
    answerText:
      "The same fact is copied into several files, so an update to one copy leaves the others stale. The copies then disagree, and no file is authoritative. A database keeps one copy and enforces constraints on it.",
    rubricPoints: [
      "States that the same fact is duplicated across files",
      "Explains that updates leave copies inconsistent or stale",
      "Notes that no copy is authoritative once they disagree",
      "Contrasts with a single controlled copy in a database",
    ],
    explanation:
      "Redundancy without control leads to update anomalies: copies drift apart and nobody knows which is right.",
    bloomLevel: "understand",
    difficulty: "medium",
    marks: 4,
  }),
  mkAs(7, "DBMS Architecture", {
    type: "essay",
    stem: "Essay: evaluate how the three-schema architecture shapes the design decisions a team makes. Argue a position, support it with at least two concrete examples, and state one trade-off you would accept.",
    media: {
      kind: "image",
      url: "/materials/information-chart.svg",
      caption: "Supporting exhibit — summarised outcomes",
    },
    answerText:
      "A strong response argues a position on data independence, grounds it in two worked examples such as adding an index or changing a view, names the trade-off it accepts, and closes with a decision rule a team could follow.",
    rubricPoints: [
      "States a clear position on data independence",
      "Supports the position with at least two concrete examples",
      "Explains a trade-off or limitation honestly",
      "Connects the argument back to design decisions in practice",
      "Closes with a reasoned conclusion rather than a summary",
    ],
    explanation:
      "Strong essays take a position, defend it with concrete evidence, and acknowledge the cost of the choice.",
    bloomLevel: "evaluate",
    difficulty: "hard",
    marks: 10,
    wordMin: 400,
    wordMax: 500,
  }),
  mkAs(8, "DBMS Architecture", {
    type: "code",
    stem: "Write a query that returns every student together with the number of subjects they are enrolled in, ordered from most to fewest.\n\nTables: students(id, name), enrolments(student_id, subject_id)",
    language: "sql",
    starterCode: "SELECT\n  -- your columns here\nFROM students s\n",
    answerText:
      "SELECT s.name, COUNT(e.subject_id) AS subjects FROM students s LEFT JOIN enrolments e ON e.student_id = s.id GROUP BY s.id, s.name ORDER BY subjects DESC;",
    rubricPoints: [
      "Selects the student name alongside a COUNT aggregate",
      "Joins students to enrolments on the student id",
      "Groups by the student before counting",
      "Orders the result descending by the count",
    ],
    explanation:
      "A LEFT JOIN keeps students with no enrolments; grouping by the student and counting gives the total.",
    bloomLevel: "apply",
    difficulty: "hard",
    marks: 8,
  }),
  mkAs(9, "Data vs Information", {
    type: "voice",
    stem: "Speak your answer: explain the difference between data and information to a first-year student. Use an analogy, then say where the analogy breaks down.",
    answerText:
      "Data is like the individual ingredients in a kitchen; information is the cooked dish that someone can actually eat. The analogy breaks down because ingredients are consumed while data can be reused endlessly to produce different information.",
    rubricPoints: [
      "Explains data and information in plain, non-technical language",
      "Uses a concrete analogy the listener would recognise",
      "Names where the analogy breaks down",
      "Ends with why the distinction matters in practice",
    ],
    explanation:
      "Explaining simply proves understanding; knowing where the analogy fails proves you understand its limits.",
    bloomLevel: "understand",
    difficulty: "medium",
    marks: 6,
    maxRecordSeconds: 120,
  }),
  mkAs(10, "DBMS Architecture", {
    type: "mcq",
    stem: "Which level of the three-schema architecture describes physical storage?",
    options: ["External", "Conceptual", "Internal", "View"],
    correctIndexes: [2],
    explanation: "The internal level defines file organisation, indexes and access paths.",
    bloomLevel: "remember",
    difficulty: "easy",
    marks: 1,
  }),
  mkAs(11, "DBMS Architecture", {
    type: "mcq",
    stem: "Adding an index changes only which level?",
    options: ["External", "Conceptual", "Internal", "All three"],
    correctIndexes: [2],
    explanation: "Indexes are a physical concern — this is physical data independence.",
    bloomLevel: "apply",
    difficulty: "medium",
    marks: 1,
  }),
  mkAs(12, "DBMS vs File Systems", {
    type: "multi",
    stem: "Which problems does a DBMS address that flat files do not? (select all)",
    options: [
      "Uncontrolled redundancy",
      "Concurrent access control",
      "Storing bytes on disk",
      "Integrity constraints",
    ],
    correctIndexes: [0, 1, 3],
    explanation:
      "File systems only store bytes; a DBMS adds redundancy control, concurrency and integrity.",
    bloomLevel: "analyze",
    difficulty: "medium",
    marks: 2,
  }),
  mkAs(13, "DBMS vs File Systems", {
    type: "truefalse",
    stem: "A database management system removes the need to think about how the data is structured.",
    options: ["True", "False"],
    correctIndexes: [1],
    explanation:
      "False. A DBMS enforces structure — the design work becomes more important, not less.",
    bloomLevel: "understand",
    difficulty: "easy",
    marks: 1,
  }),
  mkAs(14, "Data vs Information", {
    type: "mcq",
    stem: "A team reports that their weekly summary changed after they reorganised the raw rows, even though no value was edited. Which explanation is most likely?",
    options: [
      "The reorganisation changed which rows the aggregation grouped together",
      "Reorganising data always corrupts it",
      "The database silently rounded every number",
      "Column order determines the value of an aggregate",
    ],
    correctIndexes: [0],
    explanation:
      "Aggregates depend on grouping. Reshaping rows changes the groups, so the summary changes even when no value did.",
    bloomLevel: "analyze",
    difficulty: "hard",
    marks: 2,
  }),
  mkAs(15, "DBMS Architecture", {
    type: "short",
    stem: "In your own words, what does 'logical data independence' buy a team in practice?",
    answerText:
      "It means the conceptual schema can change — a table split, a column added — without rewriting every application view built on top of it. Teams can evolve the model without a coordinated rewrite.",
    rubricPoints: [
      "Defines logical data independence against the conceptual schema",
      "Explains that applications or views keep working after a change",
      "Gives a concrete example of a schema change",
      "Notes the practical benefit of evolving without a rewrite",
    ],
    explanation:
      "Logical independence isolates applications from conceptual schema change.",
    bloomLevel: "understand",
    difficulty: "medium",
    marks: 4,
  }),
];

seedQuestions.push(...seedAssessmentQuestions);




const seedOpsPracticeSets: OpsPracticeSet[] = [
  {
    id: "ops_pr_dbms_1",
    subjectId: "sub_dbms",
    chapterId: dbmsChapterId("Foundations"),
    title: "Foundations — quick drill",
    difficulty: "Easy",
    questionCount: 10,
    bloomMix: ["remember", "understand"],
    published: true,
    mode: "manual",
    questionIds: ["qb_dbms_1", "qb_dbms_2", "qb_dbms_3", "qb_dbms_4", "qb_dbms_5"],
    reveal: "immediate",
    shuffleQuestions: true,
    shuffleOptions: true,
    retakes: 3,
  },
  {
    id: "ops_pr_dbms_2",
    subjectId: "sub_dbms",
    chapterId: dbmsChapterId("Normalization"),
    title: "Normalization workout",
    difficulty: "Hard",
    questionCount: 15,
    bloomMix: ["apply", "analyze"],
    published: true,
    mode: "manual",
    questionIds: ["qb_dbms_16", "qb_dbms_17", "qb_dbms_18"],
    reveal: "end",
    timeLimitMinutes: 20,
    retakes: 2,
  },
  {
    id: "ops_pr_dbms_3",
    subjectId: "sub_dbms",
    chapterId: dbmsChapterId("SQL Basics"),
    title: "SQL sprint (auto from bank)",
    difficulty: "Mixed",
    questionCount: 8,
    bloomMix: ["understand", "apply", "analyze"],
    published: true,
    mode: "auto",
    reveal: "immediate",
    shuffleQuestions: true,
    shuffleOptions: true,
    timeLimitMinutes: 12,
    retakes: 5,
  },
];

const seedOpsAssessments: OpsAssessment[] = [
  {
    id: "ops_as_dbms_1",
    subjectId: "sub_dbms",
    title: "DBMS Round 1",
    chapterIds: [dbmsChapterId("Foundations")].filter(Boolean),
    durationMinutes: 40,
    opensOn: new Date(Date.now() - 3 * day).toISOString().slice(0, 10),
    closesOn: new Date(Date.now() + 12 * day).toISOString().slice(0, 10),
    attemptsAllowed: 3,
    published: true,
    instructions:
      "This paper covers every answer style: choice questions with diagrams, video and audio, a true/false, a short written answer, an essay, a SQL answer and one spoken answer. Your camera stays on for the duration.",
    mode: "manual",
    // Every answer format, in a deliberate order, for the live demo.
    questionIds: [
      "qb_as_dbms_1",
      "qb_as_dbms_2",
      "qb_as_dbms_3",
      "qb_as_dbms_4",
      "qb_as_dbms_5",
      "qb_as_dbms_6",
      "qb_as_dbms_7",
      "qb_as_dbms_8",
      "qb_as_dbms_9",
    ],
    shuffleQuestions: false,
    totalMarks: 34,
    passMark: 40,
    proctored: true,
    proctoring: { camera: true, microphone: true, fullScreen: true, tabSwitchLimit: 3 },
  },
  {
    id: "ops_as_dbms_found_objective",
    subjectId: "sub_dbms",
    title: "Foundations — Objective Quiz",
    chapterIds: [dbmsChapterId("Foundations")].filter(Boolean),
    durationMinutes: 20,
    opensOn: new Date(Date.now() - 20 * day).toISOString().slice(0, 10),
    closesOn: new Date(Date.now() + 20 * day).toISOString().slice(0, 10),
    attemptsAllowed: 3,
    published: true,
    instructions:
      "Objective paper — single choice, multiple choice and true/false, some with a diagram, a video or an audio clip.",
    mode: "manual",
    questionIds: [
      "qb_as_dbms_1",
      "qb_as_dbms_2",
      "qb_as_dbms_3",
      "qb_as_dbms_4",
      "qb_as_dbms_5",
      "qb_as_dbms_10",
      "qb_as_dbms_12",
      "qb_as_dbms_13",
      "qb_as_dbms_14",
    ],
    shuffleQuestions: false,
    totalMarks: 12,
    passMark: 40,
    proctored: true,
    proctoring: { camera: true, microphone: false, fullScreen: true, tabSwitchLimit: 3 },
  },
  {
    id: "ops_as_dbms_found_mixed",
    subjectId: "sub_dbms",
    title: "Foundations — Mixed Paper",
    chapterIds: [dbmsChapterId("Foundations")].filter(Boolean),
    durationMinutes: 60,
    opensOn: new Date(Date.now() - 24 * day).toISOString().slice(0, 10),
    closesOn: new Date(Date.now() + 20 * day).toISOString().slice(0, 10),
    attemptsAllowed: 2,
    published: true,
    instructions:
      "Mixed paper — written answers, an essay, a SQL answer and one spoken answer, all graded against a rubric.",
    mode: "manual",
    questionIds: [
      "qb_as_dbms_6",
      "qb_as_dbms_15",
      "qb_as_dbms_7",
      "qb_as_dbms_8",
      "qb_as_dbms_9",
      "qb_as_dbms_11",
      "qb_as_dbms_14",
    ],
    shuffleQuestions: false,
    totalMarks: 35,
    passMark: 45,
    proctored: true,
    proctoring: { camera: true, microphone: true, fullScreen: true, tabSwitchLimit: 3 },
  },
  {
    id: "ops_as_dbms_found_adaptive",
    subjectId: "sub_dbms",
    title: "Foundations — Adaptive Test",
    chapterIds: [dbmsChapterId("Foundations")].filter(Boolean),
    durationMinutes: 25,
    opensOn: new Date(Date.now() - 15 * day).toISOString().slice(0, 10),
    closesOn: new Date(Date.now() + 20 * day).toISOString().slice(0, 10),
    attemptsAllowed: 3,
    published: true,
    instructions:
      "Adaptive test — each question is chosen from your answers so far, so the paper finds your level quickly.",
    mode: "auto",
    questionCount: 10,
    adaptive: true,
    adaptiveLength: 10,
    adaptiveMinQuestions: 6,
    adaptiveEarlyStop: true,
    totalMarks: 0,
    passMark: 45,
    proctored: true,
    proctoring: { camera: true, microphone: false, fullScreen: true, tabSwitchLimit: 3 },
  },

  {
    id: "ops_as_dbms_2",
    subjectId: "sub_dbms",
    title: "DBMS Mid-term",
    chapterIds: [dbmsChapterId("Relational Model"), dbmsChapterId("SQL Basics"), dbmsChapterId("Normalization")].filter(Boolean),
    durationMinutes: 60,
    opensOn: new Date(Date.now() + 7 * day).toISOString().slice(0, 10),
    closesOn: new Date(Date.now() + 9 * day).toISOString().slice(0, 10),
    attemptsAllowed: 1,
    published: true,
    instructions: "Closed book. Calculators are not permitted. All questions carry equal marks.",
    mode: "auto",
    questionCount: 25,
    totalMarks: 25,
    passMark: 10,
    negativeMarking: 0.25,
    shuffleQuestions: true,
    proctored: true,
  },
  {
    id: "ops_as_dbms_3",
    subjectId: "sub_dbms",
    title: "DBMS Viva Voce",
    chapterIds: [
      dbmsChapterId("Foundations"),
      dbmsChapterId("Relational Model"),
      dbmsChapterId("Transactions"),
      dbmsChapterId("Normalization"),
      dbmsChapterId("SQL Basics"),
    ].filter(Boolean),
    durationMinutes: 15,
    opensOn: new Date(Date.now() - 1 * day).toISOString().slice(0, 10),
    closesOn: new Date(Date.now() + 14 * day).toISOString().slice(0, 10),
    attemptsAllowed: 1,
    published: true,
    instructions:
      "Viva voce. The AI examiner asks each question aloud; answer by speaking into your microphone while your camera stays on. You have thinking time and a fixed answer window per question.",
    mode: "manual",
    questionIds: [
      "qb_viva_dbms_1",
      "qb_viva_dbms_2",
      "qb_viva_dbms_3",
      "qb_viva_dbms_4",
      "qb_viva_dbms_5",
      "qb_viva_dbms_6",
    ],
    totalMarks: 33,
    passMark: 50,
    viva: true,
    vivaThinkSeconds: 20,
    vivaAnswerSeconds: 120,
    vivaFollowUps: 1,
    vivaRetake: true,
    proctored: true,
    proctoring: { camera: true, microphone: true, fullScreen: true, tabSwitchLimit: 3 },
  },
  {
    id: "ops_as_dbms_viva_report",
    subjectId: "sub_dbms",
    title: "Foundations Viva — Sample Report",
    chapterIds: [dbmsChapterId("Foundations")].filter(Boolean),
    durationMinutes: 8,
    opensOn: new Date(Date.now() - 6 * day).toISOString().slice(0, 10),
    closesOn: new Date(Date.now() + 21 * day).toISOString().slice(0, 10),
    attemptsAllowed: 3,
    published: true,
    instructions:
      "Viva voce. The AI examiner asks each question aloud; answer by speaking into your microphone while your camera stays on.",
    mode: "manual",
    questionIds: ["qb_viva_dbms_1", "qb_viva_dbms_2"],
    totalMarks: 11,
    passMark: 50,
    viva: true,
    vivaThinkSeconds: 20,
    vivaAnswerSeconds: 120,
    vivaFollowUps: 1,
    vivaRetake: true,
    proctored: true,
    proctoring: { camera: true, microphone: true, fullScreen: true, tabSwitchLimit: 3 },
  },
  {
    id: "ops_as_dbms_viva_take",
    subjectId: "sub_dbms",
    title: "Foundations Viva — Try It",
    chapterIds: [dbmsChapterId("Foundations")].filter(Boolean),
    durationMinutes: 8,
    opensOn: new Date(Date.now() - 1 * day).toISOString().slice(0, 10),
    closesOn: new Date(Date.now() + 21 * day).toISOString().slice(0, 10),
    attemptsAllowed: 3,
    published: true,
    instructions:
      "Viva voce. The AI examiner asks each question aloud; answer by speaking into your microphone while your camera stays on. You have thinking time and a fixed answer window per question.",
    mode: "manual",
    questionIds: ["qb_viva_dbms_1", "qb_viva_dbms_2"],
    totalMarks: 11,
    passMark: 50,
    viva: true,
    vivaThinkSeconds: 20,
    vivaAnswerSeconds: 120,
    vivaFollowUps: 1,
    vivaRetake: true,
    proctored: true,
    proctoring: { camera: true, microphone: true, fullScreen: true, tabSwitchLimit: 3 },
  },
];

/** Batch-wise windows for the DBMS mid-term (CSE sections that take the subject). */
const seedAssessmentSchedules: AssessmentSchedule[] = ["sec_cse_a", "sec_cse_b"].map((secId, i) => {
  const open = new Date(Date.now() + (7 + i) * day);
  open.setHours(10, 0, 0, 0);
  const close = new Date(open.getTime() + 90 * 60000);
  const iso = (d: Date) => d.toISOString().slice(0, 16);
  return {
    id: `ops_sch_dbms_${i + 1}`,
    assessmentId: "ops_as_dbms_2",
    batchId: `batch_${secId}`,
    sectionId: secId,
    opensAt: iso(open),
    closesAt: iso(close),
    status: "scheduled" as const,
  };
});


const initialData: StoreData = {
  schools, departments, sections, semesters, subjects,
  users, students, assessments, attempts,
  learningProgress, materials, practiceSets,
  chapters, topics,
  cohorts: [...seedDefaultCohorts(), ...sampleCustomCohorts],
  cohortActions: sampleCohortActions,
  libraryFolders: sampleLibraryFolders,
  libraryItems: sampleLibraryItems,
  cohortAssignments: sampleCohortAssignments,
  batches: seedBatches,
  contentMaterials: seedContentMaterials,
  auditLog: seedAuditLog,
  institutions: seedInstitutions,
  campuses: seedCampuses,
  campusTerms: seedCampusTerms,
  instituteTerms: seedInstituteTerms,
  programs: seedPrograms,
  subjectMeta: seedSubjectMeta,
  topicMeta: seedTopicMeta,
  flashcards: seedFlashcards,
  lessonBindings: seedLessonBindings,
  opsPracticeSets: seedOpsPracticeSets,
  opsAssessments: seedOpsAssessments,
  questions: seedQuestions,
  questionBuckets: [],
  authoredLessons: [],
  assessmentSchedules: seedAssessmentSchedules,
  tutorConfigs: [],
  contentAccess: [],
  topicReleases: [],
  subjectBatchTeaching: [],


  ownership: {},
  seedVersion: SEED_VERSION,
};

/**
 * Publishes the built-in demo content to the Academic Agent when no snapshot
 * exists yet. Without this, Ops-configured content (practice sets,
 * assessments, vivas) only appears after someone opens the Operations portal
 * in the same browser. Never overwrites an existing snapshot, so edits made
 * in Operations Admin always win.
 */
export function publishDefaultAcademicOverrides() {
  if (typeof window === "undefined") return;
  if (getAcademicOverrides()) return;
  publishAcademicOverrides(buildAcademicOverrides(initialData, initialData.institutions[0]));
}

/**
 * Returns the slice of data that belongs to one institution.
 * Records with no explicit owner belong to the KLU University demo tenant,
 * so the existing seeded content is never lost.
 */
export function scopeToInstitution(d: StoreData, institutionId: string): StoreData {
  const owns = (id: string) => (d.ownership[id] ?? PARTNER_INSTITUTION_ID) === institutionId;
  const campusesS = d.campuses.filter((c) => c.institutionId === institutionId);
  if (institutionId === PARTNER_INSTITUTION_ID && Object.keys(d.ownership).length === 0) {
    return {
      ...d,
      campuses: campusesS,
      campusTerms: (d.campusTerms ?? []).filter((t) => campusesS.some((c) => c.id === t.campusId)),
      instituteTerms: (d.instituteTerms ?? []).filter((t) => d.schools.some((s) => s.id === t.schoolId && campusesS.some((c) => c.id === s.campusId))),
    };
  }


  const schoolsS = d.schools.filter((x) => owns(x.id));
  const schoolIds = new Set(schoolsS.map((x) => x.id));
  const departmentsS = d.departments.filter((x) => schoolIds.has(x.schoolId));
  const depIds = new Set(departmentsS.map((x) => x.id));
  const subjectsS = d.subjects.filter((x) => depIds.has(x.departmentId));
  const subIds = new Set(subjectsS.map((x) => x.id));
  const sectionsS = d.sections.filter((x) => depIds.has(x.departmentId));
  const studentsS = d.students.filter((x) => depIds.has(x.departmentId));
  const stuIds = new Set(studentsS.map((x) => x.id));
  const usersS = d.users.filter((u) =>
    (u.assignments.departmentIds ?? []).some((id) => depIds.has(id)) ||
    (u.assignments.schoolIds ?? []).some((id) => schoolIds.has(id)) ||
    owns(u.id),
  );
  const chaptersS = d.chapters.filter((c) => subIds.has(c.subjectId));
  const chIds = new Set(chaptersS.map((c) => c.id));
  const topicsS = d.topics.filter((t) => chIds.has(t.chapterId));
  const topicIds = new Set(topicsS.map((t) => t.id));
  const assessmentsS = d.assessments.filter((a) => subIds.has(a.subjectId));
  const asIds = new Set(assessmentsS.map((a) => a.id));

  return {
    ...d,
    campuses: campusesS,
    campusTerms: (d.campusTerms ?? []).filter((t) =>
      campusesS.some((c) => c.id === t.campusId),
    ),
    instituteTerms: (d.instituteTerms ?? []).filter((t) => schoolIds.has(t.schoolId)),
    schools: schoolsS,
    departments: departmentsS,
    sections: sectionsS,
    subjects: subjectsS,
    students: studentsS,
    users: usersS.length ? usersS : d.users.filter((u) => owns(u.id)),
    chapters: chaptersS,
    topics: topicsS,
    assessments: assessmentsS,
    attempts: d.attempts.filter((a) => asIds.has(a.assessmentId) && stuIds.has(a.studentId)),
    learningProgress: d.learningProgress.filter((p) => subIds.has(p.subjectId)),
    materials: d.materials.filter((m) => subIds.has(m.subjectId)),
    practiceSets: d.practiceSets.filter((p) => subIds.has(p.subjectId)),
    batches: d.batches.filter((b) => depIds.has(b.departmentId)),
    contentMaterials: d.contentMaterials.filter((m) => subIds.has(m.subjectId)),
    programs: d.programs.filter((p) => p.institutionId === institutionId),
    subjectMeta: d.subjectMeta.filter((m) => subIds.has(m.subjectId)),
    topicMeta: d.topicMeta.filter((m) => topicIds.has(m.topicId)),
    flashcards: d.flashcards.filter((f) => subIds.has(f.subjectId)),
    lessonBindings: d.lessonBindings.filter((l) => subIds.has(l.subjectId)),
    opsPracticeSets: d.opsPracticeSets.filter((p) => subIds.has(p.subjectId)),
    opsAssessments: d.opsAssessments.filter((a) => subIds.has(a.subjectId)),
    questions: d.questions.filter((q) => subIds.has(q.subjectId)),
    questionBuckets: (d.questionBuckets ?? []).filter((b) => subIds.has(b.subjectId)),
    authoredLessons: d.authoredLessons.filter((l) => subIds.has(l.subjectId)),
    assessmentSchedules: d.assessmentSchedules.filter((s) =>
      d.opsAssessments.some((a) => a.id === s.assessmentId && subIds.has(a.subjectId)),
    ),
    tutorConfigs: d.tutorConfigs.filter(
      (t) => (t.scope === "institution" ? t.scopeId === institutionId : subIds.has(t.scopeId)),
    ),
    contentAccess: d.contentAccess.filter((a) => subIds.has(a.subjectId)),
    topicReleases: d.topicReleases.filter((r) => subIds.has(r.subjectId)),


    cohorts: d.cohorts.filter((c) => usersS.some((u) => u.id === c.facultyId)),
  };
}

/**
 * Narrows an already institution-scoped slice to one campus.
 * Everything hangs off the institutes on that campus, so filtering the
 * institutes and then following the same parent chain keeps it consistent.
 */
export function scopeToCampus(d: StoreData, campusId: string | null): StoreData {
  if (!campusId) return d;
  const schoolsS = d.schools.filter((s) => s.campusId === campusId);
  const schoolIds = new Set(schoolsS.map((s) => s.id));
  const departmentsS = d.departments.filter((x) => schoolIds.has(x.schoolId));
  const depIds = new Set(departmentsS.map((x) => x.id));
  const subjectsS = d.subjects.filter((x) => depIds.has(x.departmentId));
  const subIds = new Set(subjectsS.map((x) => x.id));
  const studentsS = d.students.filter((x) => depIds.has(x.departmentId));
  const usersS = d.users.filter(
    (u) =>
      (u.assignments.campusIds ?? []).includes(campusId) ||
      (u.assignments.departmentIds ?? []).some((id) => depIds.has(id)) ||
      (u.assignments.schoolIds ?? []).some((id) => schoolIds.has(id)),
  );
  return {
    ...d,
    campusTerms: (d.campusTerms ?? []).filter((t) => t.campusId === campusId),
    instituteTerms: (d.instituteTerms ?? []).filter((t) => schoolIds.has(t.schoolId)),
    schools: schoolsS,
    departments: departmentsS,
    sections: d.sections.filter((x) => depIds.has(x.departmentId)),
    subjects: subjectsS,
    students: studentsS,
    users: usersS,
    batches: d.batches.filter((b) => depIds.has(b.departmentId)),
    programs: d.programs.filter((p) => depIds.has(p.departmentId)),
    opsAssessments: d.opsAssessments.filter((a) => subIds.has(a.subjectId)),
    opsPracticeSets: d.opsPracticeSets.filter((p) => subIds.has(p.subjectId)),
  };
}

/** The campus an institute belongs to, if any. */
export function campusOfSchool(d: StoreData, schoolId: string | undefined): Campus | undefined {
  if (!schoolId) return undefined;
  const school = d.schools.find((s) => s.id === schoolId);
  return school?.campusId ? d.campuses.find((c) => c.id === school.campusId) : undefined;
}

/** The campus a department sits on, via its institute. */
export function campusOfDepartment(d: StoreData, departmentId: string | undefined): Campus | undefined {
  const dept = d.departments.find((x) => x.id === departmentId);
  return campusOfSchool(d, dept?.schoolId);
}

/** The campuses a program is offered at — its explicit list, or its department's campus. */
export function campusesOfProgram(d: StoreData, p: Program): Campus[] {
  if (p.campusIds?.length) {
    return p.campusIds
      .map((id) => d.campuses.find((c) => c.id === id))
      .filter((c): c is Campus => !!c);
  }
  const single = campusOfDepartment(d, p.departmentId);
  return single ? [single] : [];
}

/** "Main Campus · KLU-MAIN" — the label used in lists and templates. */
export function campusLabel(campus: Campus | undefined): string {
  return campus ? `${campus.name} · ${campus.code}` : "No campus";
}

/** Normalises a partner code: upper case, letters, digits and dashes only. */
export function normalizeCode(value: string): string {
  return value.trim().toUpperCase().replace(/[^A-Z0-9-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
}

/** Builds a campus code that always extends the partner code, e.g. KLU + VJA → KLU-VJA. */
export function buildCampusCode(partnerCode: string, suffix: string): string {
  const prefix = normalizeCode(partnerCode || "PTR");
  const tail = normalizeCode(suffix).replace(new RegExp(`^${prefix}-?`), "");
  return tail ? `${prefix}-${tail}` : `${prefix}-MAIN`;
}


const StoreContext = createContext<StoreContextValue | null>(null);

function withAudit(
  d: StoreData,
  action: AuditEntry["action"],
  entity: string,
  detail: string,
): StoreData {
  const entry: AuditEntry = {
    id: `au_${Math.random().toString(36).slice(2, 10)}`,
    at: new Date().toISOString(),
    actor: "Operations Admin",
    action,
    entity,
    detail,
  };
  return { ...d, auditLog: [entry, ...d.auditLog] };
}

function uid(prefix: string) {

  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Local persistence for the demo store. Bump the version whenever the shape of
 * `StoreData` changes so stale payloads are discarded instead of crashing.
 */
const STORE_KEY = "ops.store.v2";

const LEGACY_BUILT_IN_INSTITUTIONS: Record<
  string,
  { oldName: string; name: string; shortName: string; logoText: string }
> = {
  [PARTNER_INSTITUTION_ID]: {
    oldName: "Partner University",
    name: "KLU University",
    shortName: "KLU",
    logoText: "KLU",
  },
  [NEW_INSTITUTION_ID]: {
    oldName: "New University",
    name: "SRM University",
    shortName: "SRM",
    logoText: "SRM",
  },
};

export function migrateLegacyInstitutionNames(institutions: Institution[]): Institution[] {
  return institutions.map((institution) => {
    const migration = LEGACY_BUILT_IN_INSTITUTIONS[institution.id];
    if (!migration || institution.name !== migration.oldName) return institution;
    return {
      ...institution,
      name: migration.name,
      shortName: migration.shortName,
      logoText: migration.logoText,
    };
  });
}

/**
 * Backfills partner codes, gives every partner a Main Campus and puts every
 * campus-less institute on it. Saved browsers self-heal on the next load,
 * so nobody has to reset their data for the campus layer to work.
 */
export function migrateCampusLayer(d: StoreData): StoreData {
  const institutions = d.institutions.map((i) =>
    i.code ? i : { ...i, code: normalizeCode(i.shortName || i.logoText || i.name.slice(0, 3)) },
  );
  const campuses = [...(d.campuses ?? [])];
  const mainByInstitution = new Map<string, string>();
  for (const inst of institutions) {
    const existing = campuses.filter((c) => c.institutionId === inst.id);
    if (existing.length) {
      mainByInstitution.set(inst.id, existing[0].id);
      continue;
    }
    const campus: Campus = {
      id: `cam_${inst.id.replace(/^inst_/, "")}_main`,
      institutionId: inst.id,
      name: "Main Campus",
      code: buildCampusCode(inst.code, "MAIN"),
    };
    campuses.push(campus);
    mainByInstitution.set(inst.id, campus.id);
  }
  const schools = d.schools.map((s) => {
    if (s.campusId && campuses.some((c) => c.id === s.campusId)) return s;
    const ownerId = d.ownership[s.id] ?? PARTNER_INSTITUTION_ID;
    const campusId = mainByInstitution.get(ownerId) ?? mainByInstitution.get(PARTNER_INSTITUTION_ID);
    return campusId ? { ...s, campusId } : s;
  });
  // Per-campus term schedules. Snapshots saved before this existed copy the
  // partner-wide dates onto every campus so nothing changes for them; campuses
  // created afterwards start empty and must be set up.
  const campusTerms: CampusTerm[] = Array.isArray(d.campusTerms)
    ? d.campusTerms
    : campuses.flatMap((c) =>
        d.semesters.map((s) => ({
          id: `ct_${c.id}_${s.id}`,
          campusId: c.id,
          semesterId: s.id,
          startDate: s.startDate,
          endDate: s.endDate,
          isCurrent: s.isCurrent,
        })),
      );
  const instituteTerms = Array.isArray(d.instituteTerms) ? d.instituteTerms : [];
  const programs = d.programs.map((p) => ({
    ...p,
    schoolId: p.schoolId || schools.find((s) => s.id === d.departments.find((x) => x.id === p.departmentId)?.schoolId)?.id || "",
  }));
  const batches = d.batches.map((b) => ({
    ...b,
    semesterIds: b.semesterIds?.length ? b.semesterIds : [b.semesterId ?? activeSemesterId(d)].filter(Boolean),
  }));
  return { ...d, institutions, campuses, schools, campusTerms, instituteTerms, programs, batches };
}

/**
 * Tops up the built-in demo records on a snapshot saved by an older release:
 * partner codes, the bundled campuses, their term schedules and the seeded
 * staff designations. Matching is by id and only fills gaps, so records the
 * user created or edited are never overwritten or removed.
 */
export function reconcileSeed(d: StoreData): StoreData {
  if (d.seedVersion === SEED_VERSION) return d;

  const seedInstById = new Map(seedInstitutions.map((i) => [i.id, i]));
  const institutions = d.institutions.map((i) => {
    const s = seedInstById.get(i.id);
    if (!s) return i;
    return {
      ...i,
      code: i.code || s.code,
      shortName: i.shortName || s.shortName,
      logoText: i.logoText || s.logoText,
    };
  });

  // Bundled campuses come back only when their partner still has no campus,
  // so a partner the user reorganised keeps their own structure.
  const campuses = [...(d.campuses ?? [])];
  for (const c of seedCampuses) {
    if (campuses.some((x) => x.id === c.id)) continue;
    if (!institutions.some((i) => i.id === c.institutionId)) continue;
    if (campuses.some((x) => x.institutionId === c.institutionId)) continue;
    campuses.push(c);
  }

  const campusTerms = [...(d.campusTerms ?? [])];
  for (const ct of seedCampusTerms) {
    if (!campuses.some((c) => c.id === ct.campusId)) continue;
    const clash = campusTerms.some(
      (x) => x.id === ct.id || (x.campusId === ct.campusId && x.semesterId === ct.semesterId),
    );
    if (!clash) campusTerms.push(ct);
  }

  const seedUserById = new Map(initialData.users.map((u) => [u.id, u]));
  const users = d.users.map((u) => {
    if (u.designation) return u;
    const s = seedUserById.get(u.id);
    return s?.designation ? { ...u, designation: s.designation } : u;
  });

  const programs = d.programs.map((p) => ({
    ...p,
    schoolId: p.schoolId || d.departments.find((x) => x.id === p.departmentId)?.schoolId || "",
  }));
  const batches = d.batches.map((b) => ({
    ...b,
    semesterIds: b.semesterIds?.length ? b.semesterIds : [b.semesterId ?? activeSemesterId(d)].filter(Boolean),
  }));
  return { ...d, institutions, campuses, campusTerms, instituteTerms: d.instituteTerms ?? [], programs, batches, users, seedVersion: SEED_VERSION };
}

export function migrateItemReleases(d: StoreData): StoreData {
  return { ...d,
    opsPracticeSets: d.opsPracticeSets.map((p) => ({ ...p, releases: p.releases ?? [] })),
    opsAssessments: d.opsAssessments.map((a) => ({ ...a, releases: a.releases ?? migrateSchedules(a.id, d.assessmentSchedules, d.institutions.find((i) => i.id === d.ownership[a.subjectId])?.timeZone ?? DEFAULT_RELEASE_ZONE) })),
  };
}

function loadPersistedStore(): StoreData | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoreData;
    // Campuses arrived after the first releases — default before the shape check
    // so existing snapshots migrate instead of being thrown away.
    if (!Array.isArray(parsed.campuses)) parsed.campuses = [];
    if (!Array.isArray(parsed.questionBuckets)) parsed.questionBuckets = [];
    // Every key present in the seed must exist in the payload, otherwise the
    // saved shape predates a change and is thrown away. Additive keys are the
    // exception: they are repaired from the seed instead of discarding the data.
    const ADDITIVE_KEYS: (keyof StoreData)[] = ["campusTerms", "instituteTerms", "seedVersion", "questionBuckets"];
    for (const key of Object.keys(initialData) as (keyof StoreData)[]) {
      if (ADDITIVE_KEYS.includes(key)) continue;
      if (parsed[key] === undefined) return null;
    }
    // Migrate subjects saved before teaching teams existed.
    parsed.subjects = parsed.subjects.map((s) =>
      Array.isArray(s.facultyIds) ? s : { ...s, facultyIds: s.facultyId ? [s.facultyId] : [] },
    );
    // Batches saved before batch types existed are core batches.
    parsed.batches = parsed.batches.map((b) => (b.kind ? b : { ...b, kind: "core" as BatchKind }));
    // Refresh only untouched legacy names on the two bundled partners. This
    // preserves user-created partners and intentional renames while allowing
    // existing browsers to receive updated demo labels without a data reset.
    parsed.institutions = migrateLegacyInstitutionNames(parsed.institutions);
    return reconcileSeed(migrateCampusLayer(parsed));
  } catch {
    return null;
  }
}

function persistStore(d: StoreData) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORE_KEY, JSON.stringify(d));
  } catch {
    // Quota exceeded on very large imports — keep the session working in memory.
  }
}

function clearPersistedStore() {
  if (typeof window === "undefined") return;
  try { window.localStorage.removeItem(STORE_KEY); } catch {}
}

/** Every teacher on a subject's teaching team. */
export function subjectTeachers(data: StoreData, subjectId: string): AdminUser[] {
  const sub = data.subjects.find((s) => s.id === subjectId);
  if (!sub) return [];
  const ids = sub.facultyIds ?? (sub.facultyId ? [sub.facultyId] : []);
  return ids
    .map((id) => data.users.find((u) => u.id === id))
    .filter((u): u is AdminUser => Boolean(u));
}

/** Teachers explicitly named for a subject within one batch (empty = none assigned; no fallback). */
/** "Asha Rao, Vikram Iyer" — the whole teaching team, or "—" when empty. */
export function subjectTeacherNames(data: StoreData, subjectId: string | undefined): string {
  if (!subjectId) return "—";
  const names = subjectTeachers(data, subjectId).map((u) => u.name);
  return names.length ? names.join(", ") : "—";
}

export function batchSubjectTeachers(data: StoreData, subjectId: string, batchId: string): AdminUser[] {
  const row = data.subjectBatchTeaching.find((t) => t.subjectId === subjectId && t.batchId === batchId);
  if (!row) return [];
  return row.facultyIds
    .map((id) => data.users.find((u) => u.id === id))
    .filter((u): u is AdminUser => Boolean(u));
}

/** Every batch a student belongs to (a student can be in several at once). */
export function batchesForStudent(data: StoreData, studentId: string): Batch[] {
  return data.batches.filter((b) => b.studentIds.includes(studentId));
}

/** Union of the subjects from all of a student's batches plus manual enrolments. */
export function subjectIdsForStudent(data: StoreData, student: Student): string[] {
  const ids = new Set(student.enrolledSubjectIds);
  for (const b of batchesForStudent(data, student.id)) b.subjectIds.forEach((id) => ids.add(id));
  return [...ids];
}

/** Which of the student's batches provide a given subject. */
export function batchesProvidingSubject(data: StoreData, studentId: string, subjectId: string): Batch[] {
  return batchesForStudent(data, studentId).filter((b) => b.subjectIds.includes(subjectId));
}




export function StoreProvider({ children, initialRole }: { children: ReactNode; initialRole?: Role }) {
  const [rawData, setData] = useState<StoreData>(() => freezePublishedAssessments(migrateItemReleases(initialData)));
  const dataRef = useRef(rawData);
  dataRef.current = rawData;
  // Domain guards live at the mutation boundary, so bulk/import actions cannot bypass UI locks.
  const editData = (propose: (d: StoreData) => StoreData): boolean => {
    const before = dataRef.current;
    const proposed = propose(before);
    const next = { ...proposed,
      opsPracticeSets: proposed.opsPracticeSets.map((p) => ({ ...p, releases: (p.releases ?? []).map((r) => ({ ...r, itemId: p.id, itemType: "practice" as const })) })),
      opsAssessments: proposed.opsAssessments.map((a) => ({ ...a, releases: (a.releases ?? []).map((r) => ({ ...r, itemId: a.id, itemType: "assessment" as const })) })),
    };
    const errors = editTransitionErrors(before, next, assessmentsInProgress());
    for (const [items, type] of [[next.opsPracticeSets, "practice"], [next.opsAssessments, "assessment"]] as const) {
      for (const item of items) {
        const previous = type === "practice" ? before.opsPracticeSets.find((p) => p.id === item.id) : before.opsAssessments.find((p) => p.id === item.id);
        if (JSON.stringify(previous?.releases) !== JSON.stringify(item.releases)) errors.push(...releaseErrors(item.releases ?? [], type, next.institutions.find((i) => i.id === next.ownership[item.subjectId])?.timeZone ?? DEFAULT_RELEASE_ZONE));
      }
    }
    if (errors.length) {
      toast.error("Change refused", { description: errors.join("\n"), duration: 10000 });
      return false;
    }
    const accepted = preparePublicationTransition(before, next);
    dataRef.current = accepted;
    setData(accepted);
    return true;
  };
  const [hydrated, setHydrated] = useState(false);
  const [activeInstitutionId, setActiveInstitutionIdState] = useState<string>(PARTNER_INSTITUTION_ID);
  // null = "All campuses". Switching partner always resets it.
  const [activeCampusId, setActiveCampusIdState] = useState<string | null>(null);
  const setActiveCampusId = (id: string | null) => {
    setActiveCampusIdState(id);
    if (typeof window !== "undefined") {
      try {
        if (id) window.localStorage.setItem("ops.activeCampusId", id);
        else window.localStorage.removeItem("ops.activeCampusId");
      } catch {}
    }
  };
  const setActiveInstitutionId = (id: string) => {
    setActiveInstitutionIdState(id);
    setActiveCampusId(null);
    if (typeof window !== "undefined") {
      try { window.localStorage.setItem("ops.activeInstitutionId", id); } catch {}
    }
  };
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("ops.activeInstitutionId");
      if (saved && initialData.institutions.some((i) => i.id === saved)) setActiveInstitutionIdState(saved);
      const savedCampus = window.localStorage.getItem("ops.activeCampusId");
      if (savedCampus) setActiveCampusIdState(savedCampus);
    } catch {}
  }, []);

  // ---- Persistence: the whole operational dataset survives a reload. ----
  useEffect(() => {
    const restored = loadPersistedStore();
    setData(freezePublishedAssessments(migrateItemReleases(restored ?? initialData)));
    setHydrated(true);
  }, []);
  useEffect(() => {
    if (hydrated) persistStore(rawData);
  }, [rawData, hydrated]);
  const resetDemoData = () => {
    clearPersistedStore();
    setData(freezePublishedAssessments(migrateItemReleases(initialData)));
  };

  const institutionData = useMemo(
    () => scopeToInstitution(rawData, activeInstitutionId),
    [rawData, activeInstitutionId],
  );
  const campuses = institutionData.campuses;
  // Drop a stale campus filter when the partner (or the campus) disappears.
  const effectiveCampusId =
    activeCampusId && campuses.some((c) => c.id === activeCampusId) ? activeCampusId : null;
  const data = useMemo(
    () => scopeToCampus(institutionData, effectiveCampusId),
    [institutionData, effectiveCampusId],
  );
  const institution =
    rawData.institutions.find((i) => i.id === activeInstitutionId) ?? rawData.institutions[0];


  const [currentUserId, setCurrentUserIdState] = useState<string>(() => {
    if (initialRole) {
      const u = initialData.users.find((u) => u.role === initialRole);
      if (u) return u.id;
    }
    if (typeof window === "undefined") return "u_fac1";
    const saved = window.localStorage.getItem("admin.currentUserId");
    if (saved && initialData.users.some((u) => u.id === saved)) return saved;
    return "u_fac1";
  });
  const setCurrentUserId = (id: string) => {
    setCurrentUserIdState(id);
    if (typeof window !== "undefined") {
      try { window.localStorage.setItem("admin.currentUserId", id); } catch {}
    }
  };
  // The term in view follows the selected campus; an explicit pick only sticks
  // while it is a term that campus has actually set up.
  const [termOverride, setTermOverride] = useState<string | null>(null);
  const campusDefaultTermId = effectiveCampusId
    ? currentTermIdFor(institutionData, effectiveCampusId)
    : activeSemesterId(institutionData);
  const overrideUsable =
    termOverride &&
    (effectiveCampusId
      ? termsSetUpFor(institutionData, effectiveCampusId).some((s) => s.id === termOverride)
      : institutionData.semesters.some((s) => s.id === termOverride));
  const currentSemesterId =
    (overrideUsable ? termOverride! : campusDefaultTermId) || activeSemesterId(institutionData);
  const setCurrentSemesterId = (id: string) => setTermOverride(id);

  const currentUser = useMemo(
    () => data.users.find((u) => u.id === currentUserId) ?? data.users[0] ?? rawData.users[0],
    [data.users, rawData.users, currentUserId],
  );

  // Publish the configured content to the Academic Agent (no backend; same session + localStorage).
  useEffect(() => {
    publishAcademicOverrides(buildAcademicOverrides(data, institution));
  }, [data, institution]);

  const value: StoreContextValue = {
    data,
    allData: rawData,
    partnerData: institutionData,
    institution,
    institutions: rawData.institutions,
    activeInstitutionId,
    setActiveInstitutionId,
    campuses,
    activeCampusId: effectiveCampusId,
    setActiveCampusId,
    saveInstitution: ({ id, ...patch }) =>
      setData((d) =>
        withAudit(
          {
            ...d,
            institutions: d.institutions.map((i) =>
              i.id === (id ?? activeInstitutionId) ? { ...i, ...patch } : i,
            ),
          },
          "update",
          "Institution",
          patch.name ?? "",
        ),
      ),
    deleteInstitution: (id) =>
      setData((d) =>
        withAudit(
          { ...d, institutions: d.institutions.filter((i) => i.id !== id) },
          "delete",
          "Institution",
          d.institutions.find((i) => i.id === id)?.name ?? "",
        ),
      ),
    createInstitution: (input) => {
      const id = uid("inst");
      const shortName = input.shortName?.trim() || input.name.trim();
      const record: Institution = {
        id,
        name: input.name.trim(),
        shortName,
        code: normalizeCode(input.code?.trim() || shortName.slice(0, 6)),
        logoText: (input.logoText?.trim() || input.name.trim().slice(0, 2)).toUpperCase(),
        brandAccent: input.brandAccent || "#7c5cff",
        contactEmail: input.contactEmail?.trim() ?? "",
        website: input.website?.trim() ?? "",
        gradingScheme: input.gradingScheme ?? "percentage",
        passMark: input.passMark ?? 40,
        ragRed: input.ragRed ?? 50,
        ragGreen: input.ragGreen ?? 75,
        weakTopicThreshold: input.weakTopicThreshold ?? 45,
      };
      // Every partner starts with one campus so institutes always have a home.
      const campus: Campus = {
        id: uid("cam"),
        institutionId: id,
        name: "Main Campus",
        code: buildCampusCode(record.code, "MAIN"),
      };
      setData((d) =>
        withAudit(
          { ...d, institutions: [...d.institutions, record], campuses: [...d.campuses, campus] },
          "create",
          "Institution",
          record.name,
        ),
      );
      setActiveInstitutionId(id);
      return id;
    },
    saveProgram: ({ id, name, code, schoolId, departmentId, campusIds, schoolIds, departmentIds, degreeType, durationYears, totalCredits }) =>
      setData((d) =>
        withAudit(
          id
            ? {
                ...d,
                programs: d.programs.map((p) =>
                  p.id === id
                    ? { ...p, name, code, schoolId, departmentId, campusIds: campusIds ?? p.campusIds, schoolIds: schoolIds ?? p.schoolIds, departmentIds: departmentIds ?? p.departmentIds, degreeType: degreeType ?? p.degreeType, durationYears: durationYears ?? p.durationYears, totalCredits: totalCredits ?? p.totalCredits }
                    : p,
                ),
              }
            : {
                ...d,
                programs: [
                  ...d.programs,
                  {
                    id: uid("prog"),
                    institutionId: activeInstitutionId,
                    name,
                    code,
                    schoolId,
                    departmentId,
                    campusIds,
                    schoolIds,
                    departmentIds,
                    degreeType: degreeType ?? "UG",
                    durationYears: durationYears ?? 4,
                    totalCredits: totalCredits ?? 160,
                  },
                ],
              },
          id ? "update" : "create",
          "Program",
          name,
        ),
      ),
    deleteProgram: (id) =>
      setData((d) => {
        const report = describeDeletion(d, "program", id);
        if (report.blocked) return d;
        return withAudit({ ...d, programs: d.programs.filter((p) => p.id !== id) }, "delete", "Program",
          deletionAuditDetail(report));
      }),
    saveSemester: ({ id, label, code, startDate, endDate }) =>
      setData((d) =>
        withAudit(
          id
            ? { ...d, semesters: d.semesters.map((s) => (s.id === id ? { ...s, label, code, startDate, endDate } : s)) }
            : { ...d, semesters: [...d.semesters, { id: uid("sem"), label, code, startDate, endDate, isCurrent: false }] },
          id ? "update" : "create",
          "Term",
          label,
        ),
      ),
    deleteSemester: (id) =>
      setData((d) =>
        withAudit({
          ...d,
          semesters: d.semesters.filter((s) => s.id !== id),
          campusTerms: (d.campusTerms ?? []).filter((t) => t.semesterId !== id),
          instituteTerms: (d.instituteTerms ?? []).filter((t) => t.semesterId !== id),
        }, "delete", "Term",
          d.semesters.find((s) => s.id === id)?.label ?? id),
      ),
    setCurrentTerm: (id) => {
      setCurrentSemesterId(id);
      setData((d) =>
        withAudit(
          { ...d, semesters: d.semesters.map((s) => ({ ...s, isCurrent: s.id === id })) },
          "update",
          "Term",
          `Active term set to ${d.semesters.find((s) => s.id === id)?.label ?? id}`,
        ),
      );
    },
    saveCampusTerm: ({ campusId, semesterId, startDate, endDate }) =>
      setData((d) => {
        const rows = d.campusTerms ?? [];
        const existing = rows.find((t) => t.campusId === campusId && t.semesterId === semesterId);
        const campus = d.campuses.find((c) => c.id === campusId);
        const term = d.semesters.find((s) => s.id === semesterId);
        const campusTerms = existing
          ? rows.map((t) => (t.id === existing.id ? { ...t, startDate, endDate } : t))
          : [...rows, { id: uid("ct"), campusId, semesterId, startDate, endDate, isCurrent: false }];
        // Keep the term's own span as the envelope of its campuses, so lists
        // that sort terms chronologically stay in order.
        const span = campusTerms.filter((t) => t.semesterId === semesterId);
        const starts = span.map((t) => t.startDate).filter(Boolean).sort();
        const ends = span.map((t) => t.endDate).filter(Boolean).sort();
        return withAudit(
          {
            ...d,
            campusTerms,
            semesters: d.semesters.map((s) =>
              s.id === semesterId
                ? { ...s, startDate: starts[0] ?? s.startDate, endDate: ends[ends.length - 1] ?? s.endDate }
                : s,
            ),
          },
          existing ? "update" : "create",
          "Term",
          `${term?.label ?? semesterId} · ${campus?.name ?? campusId} — ${startDate} → ${endDate}`,
        );
      }),
    removeCampusTerm: (campusId, semesterId) =>
      setData((d) => {
        const campus = d.campuses.find((c) => c.id === campusId);
        const term = d.semesters.find((s) => s.id === semesterId);
        return withAudit(
          {
            ...d,
            campusTerms: (d.campusTerms ?? []).filter(
              (t) => !(t.campusId === campusId && t.semesterId === semesterId),
            ),
          },
          "delete",
          "Term",
          `${term?.label ?? semesterId} removed from ${campus?.name ?? campusId}`,
        );
      }),
    setCampusCurrentTerm: (campusId, semesterId) => {
      setTermOverride(null);
      setData((d) => {
        const campus = d.campuses.find((c) => c.id === campusId);
        const term = d.semesters.find((s) => s.id === semesterId);
        return withAudit(
          {
            ...d,
            campusTerms: (d.campusTerms ?? []).map((t) =>
              t.campusId === campusId ? { ...t, isCurrent: t.semesterId === semesterId } : t,
            ),
            // Keep the partner-wide flag pointing at the newest active term,
            // which is what "All campuses" views fall back to.
            semesters: d.semesters.map((s) => ({ ...s, isCurrent: s.id === semesterId })),
          },
          "update",
          "Term",
          `${campus?.name ?? campusId}: active term set to ${term?.label ?? semesterId}`,
        );
      });
    },
    saveInstituteTerm: ({ schoolId, semesterId, startDate, endDate }) =>
      setData((d) => {
        const rows = d.instituteTerms ?? [];
        const existing = rows.find((t) => t.schoolId === schoolId && t.semesterId === semesterId);
        return withAudit({
          ...d,
          instituteTerms: existing
            ? rows.map((t) => t.id === existing.id ? { ...t, startDate, endDate } : t)
            : [...rows, { id: uid("it"), schoolId, semesterId, startDate, endDate, isCurrent: false }],
        }, existing ? "update" : "create", "Term", `${d.schools.find((s) => s.id === schoolId)?.name ?? schoolId} institute override`);
      }),
    removeInstituteTerm: (schoolId, semesterId) =>
      setData((d) => withAudit({
        ...d,
        instituteTerms: (d.instituteTerms ?? []).filter((t) => !(t.schoolId === schoolId && t.semesterId === semesterId)),
      }, "delete", "Term", `${d.schools.find((s) => s.id === schoolId)?.name ?? schoolId} institute override`)),
    setInstituteCurrentTerm: (schoolId, semesterId) =>
      setData((d) => withAudit({
        ...d,
        instituteTerms: (d.instituteTerms ?? []).map((t) => t.schoolId === schoolId ? { ...t, isCurrent: t.semesterId === semesterId } : t),
      }, "update", "Term", `${d.schools.find((s) => s.id === schoolId)?.name ?? schoolId}: active term set to ${termLabel(d, semesterId)}`)),
    saveSubjectMeta: (subjectId, patch) =>
      setData((d) => {
        const exists = d.subjectMeta.some((m) => m.subjectId === subjectId);
        return withAudit(
          {
            ...d,
            subjectMeta: exists
              ? d.subjectMeta.map((m) => (m.subjectId === subjectId ? { ...m, ...patch } : m))
              : [
                  ...d.subjectMeta,
                  {
                    subjectId,
                    credits: 4,
                    type: "core",
                    description: "",
                    outcomes: [],
                    bloomTargets: { ...defaultBloomTargets },
                    ...patch,
                  } as SubjectMeta,
                ],
          },
          "update",
          "Subject setup",
          d.subjects.find((s) => s.id === subjectId)?.name ?? subjectId,
        );
      }),
    saveTopicMeta: (topicId, patch) =>
      setData((d) => {
        const exists = d.topicMeta.some((m) => m.topicId === topicId);
        return {
          ...d,
          topicMeta: exists
            ? d.topicMeta.map((m) => (m.topicId === topicId ? { ...m, ...patch } : m))
            : [
                ...d.topicMeta,
                {
                  topicId,
                  difficulty: "medium",
                  bloomLevel: "understand",
                  estimatedMinutes: 30,
                  published: true,
                  assessed: false,
                  ...patch,
                } as TopicMeta,
              ],
        };
      }),
    saveFlashcard: ({ id, subjectId, topicId, question, options, correctIndex, explanation, published }) =>
      setData((d) =>
        withAudit(
          id
            ? {
                ...d,
                flashcards: d.flashcards.map((f) =>
                  f.id === id
                    ? { ...f, subjectId, topicId, question, options, correctIndex, explanation: explanation ?? f.explanation, published: published ?? f.published }
                    : f,
                ),
              }
            : {
                ...d,
                flashcards: [
                  ...d.flashcards,
                  { id: uid("fc"), subjectId, topicId, question, options, correctIndex, explanation: explanation ?? "", published: published ?? true },
                ],
              },
          id ? "update" : "create",
          "Flashcard",
          question,
        ),
      ),
    deleteFlashcard: (id) =>
      setData((d) => withAudit({ ...d, flashcards: d.flashcards.filter((f) => f.id !== id) }, "delete", "Flashcard", id)),
    saveOpsPracticeSet: (input) =>
      editData((d) =>
        withAudit(
          input.id
            ? {
                ...d,
                opsPracticeSets: d.opsPracticeSets.map((p) => (p.id === input.id ? { ...p, ...input } : p)),
              }
            : {
                ...d,
                opsPracticeSets: [
                  ...d.opsPracticeSets,
                  {
                    difficulty: "Mixed",
                    questionCount: 10,
                    bloomMix: ["understand"],
                    published: true,
                    mode: "auto",
                    questionIds: [],
                    shuffleQuestions: true,
                    shuffleOptions: true,
                    reveal: "immediate",
                    retakes: 3,
                    ...input,
                    id: uid("opr"),
                  } as OpsPracticeSet,
                ],
              },
          input.id ? "update" : "create",
          "Practice set",
          input.title,
        ),
      ),
    deleteOpsPracticeSet: (id) =>
      editData((d) => withAudit({ ...d, opsPracticeSets: d.opsPracticeSets.map((p) => (p.id === id ? { ...p, active: false, published: false } : p)) }, "delete", "Practice set", id)),
    saveOpsAssessment: (input) =>
      editData((d) =>
        withAudit(
          input.id
            ? {
                ...d,
                opsAssessments: d.opsAssessments.map((a) => (a.id === input.id ? { ...a, ...input } : a)),
              }
            : {
                ...d,
                opsAssessments: [
                  ...d.opsAssessments,
                  {
                    chapterIds: [],
                    durationMinutes: 20,
                    opensOn: new Date().toISOString().slice(0, 10),
                    closesOn: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
                    attemptsAllowed: 1,
                    published: false,
                    mode: "auto",
                    questionIds: [],
                    questionCount: 20,
                    totalMarks: 20,
                    passMark: 40,
                    negativeMarking: 0,
                    shuffleQuestions: true,
                    proctored: false,
                    instructions: "",
                    ...input,
                    id: uid("oas"),
                  } as OpsAssessment,
                ],
              },
          input.id ? "update" : "create",
          "Assessment",
          input.title,
        ),
      ),
    deleteOpsAssessment: (id) =>
      editData((d) =>
        withAudit(
          {
            ...d,
            // Delete = deactivate: the paper and its schedules are kept for past attempts.
            opsAssessments: d.opsAssessments.map((a) => (a.id === id ? { ...a, active: false, published: false } : a)),
          },
          "delete",
          "Assessment",
          id,
        ),
      ),

    // ----- Question bank -----
    updateQuestionTts: (id, patch, auditDetail) =>
      setData((d) => {
        const apply = (q: QuestionItem) => {
          if (q.id !== id) return q;
          // Check again inside the state update: React may have saved newer text since the job read it.
          if (patch.ttsStatus === "ready" && patch.ttsSourceText !== undefined && patch.ttsSourceText !== spokenTextOf(q)) return q;
          return { ...q, ...patch };
        };
        const next = {
          ...d,
          questions: d.questions.map(apply),
          opsPracticeSets: d.opsPracticeSets.map((s) => s.customQuestions?.some((q) => q.id === id) ? { ...s, customQuestions: s.customQuestions.map(apply) } : s),
          opsAssessments: d.opsAssessments.map((s) => s.customQuestions?.some((q) => q.id === id) ? { ...s, customQuestions: s.customQuestions.map(apply) } : s),
        };
        return auditDetail ? withAudit(next, "update", "Question audio", auditDetail) : next;
      }),
    saveQuestion: (input) =>
      editData((d) =>
        withAudit(
          input.id
            ? {
                ...d,
                questions: d.questions.map((q) => {
                  if (q.id !== input.id) return q;
                  const next = { ...q, ...input };
                  return { ...next, ...audioAfterEdit(q, next) };
                }),
              }
            : {
                ...d,
                questions: [
                  ...d.questions,
                  {
                    type: "mcq",
                    options: [],
                    correctIndexes: [0],
                    explanation: "",
                    bloomLevel: "understand",
                    difficulty: "medium",
                    marks: 1,
                    tags: [],
                    published: true,
                    ...input,
                    id: uid("qb"),
                  } as QuestionItem,
                ],
              },
          input.id ? "update" : "create",
          "Question",
          input.stem,
        ),
      ),
    // Delete = deactivate: the question stays for past attempts but is never used or counted again.
    deleteQuestion: (id) =>
      editData((d) =>
        withAudit(
          { ...d, questions: d.questions.map((q) => (q.id === id ? { ...q, active: false, published: false } : q)) },
          "delete", "Question", `Deactivated ${id}`,
        ),
      ),
    deleteQuestions: (ids) =>
      editData((d) =>
        withAudit(
          { ...d, questions: d.questions.map((q) => (ids.includes(q.id) ? { ...q, active: false, published: false } : q)) },
          "delete", "Question", `Deactivated ${ids.length} questions`,
        ),
      ),
    addQuestions: (items, auditDetail, bucketId) =>
      editData((d) =>
        withAudit(
          {
            ...d,
            questions: [...d.questions, ...items],
            questionBuckets: bucketId
              ? d.questionBuckets.map((b) => (b.id === bucketId ? { ...b, questionIds: [...b.questionIds, ...items.map((q) => q.id)] } : b))
              : d.questionBuckets,
          },
          "create", "Question", auditDetail,
        ),
      ),
    addQuestionBucket: (bucket) =>
      editData((d) => withAudit({ ...d, questionBuckets: [...d.questionBuckets, bucket] }, "create", "Question bucket", bucket.name)),
    deleteQuestionBucket: (id) =>
      editData((d) =>
        withAudit({ ...d, questionBuckets: d.questionBuckets.map((b) => (b.id === id ? { ...b, active: false } : b)) }, "delete", "Question bucket", id),
      ),
    renameQuestionBucket: (id, name) =>
      editData((d) =>
        withAudit({ ...d, questionBuckets: d.questionBuckets.map((b) => (b.id === id ? { ...b, name } : b)) }, "update", "Question bucket", name),
      ),
    addToQuestionBucket: (bucketId, questionIds) =>
      editData((d) =>
        withAudit(
          {
            ...d,
            questionBuckets: d.questionBuckets.map((b) =>
              b.id === bucketId ? { ...b, questionIds: [...new Set([...b.questionIds, ...questionIds])] } : b,
            ),
          },
          "update", "Question bucket", `Added ${questionIds.length} questions`,
        ),
      ),
    removeFromQuestionBucket: (bucketId, questionId) =>
      editData((d) => ({
        ...d,
        questionBuckets: d.questionBuckets.map((b) =>
          b.id === bucketId ? { ...b, questionIds: b.questionIds.filter((x) => x !== questionId) } : b,
        ),
      })),
    patchQuestions: (ids, patch, auditDetail) =>
      editData((d) =>
        withAudit(
          { ...d, questions: d.questions.map((q) => (ids.includes(q.id) ? { ...q, ...patch } : q)) },
          "update", "Question", auditDetail,
        ),
      ),
    setQuestionsPublished: (ids, published) =>
      editData((d) =>
        withAudit(
          { ...d, questions: d.questions.map((q) => (ids.includes(q.id) ? { ...q, published } : q)) },
          "update",
          "Question",
          `${ids.length} questions ${published ? "published" : "unpublished"}`,
        ),
      ),
    importQuestions: (subjectId, items, bank = "practice") => {
      const clean = items.filter((i) => (i.stem ?? "").trim().length > 0);
      const accepted = editData((d) =>
        withAudit(
          {
            ...d,
            questions: [
              ...d.questions,
              ...clean.map(
                (i) =>
                  ({
                    type: "mcq",
                    options: [],
                    correctIndexes: [0],
                    explanation: "",
                    bloomLevel: "understand",
                    difficulty: "medium",
                    marks: 1,
                    tags: [],
                    published: true,
                    ...i,
                    subjectId,
                    bank: i.bank ?? bank,
                    id: uid("qb"),
                  }) as QuestionItem,
              ),
            ],
          },
          "create",
          "Question",
          `Imported ${clean.length} questions`,
        ),
      );
      return accepted ? clean.length : 0;
    },

    // ----- Authored interactive lessons -----
    saveAuthoredLesson: ({ id, subjectId, topicId, lesson, published }) =>
      setData((d) => {
        const existing = id
          ? d.authoredLessons.find((l) => l.id === id)
          : d.authoredLessons.find((l) => l.subjectId === subjectId && l.topicId === topicId);
        const next: AuthoredLesson = {
          id: existing?.id ?? uid("alsn"),
          subjectId,
          topicId,
          lesson,
          published: published ?? existing?.published ?? false,
          updatedAt: new Date().toISOString(),
        };
        return withAudit(
          {
            ...d,
            authoredLessons: existing
              ? d.authoredLessons.map((l) => (l.id === existing.id ? next : l))
              : [...d.authoredLessons, next],
          },
          existing ? "update" : "create",
          "Lesson",
          topicId,
        );
      }),
    deleteAuthoredLesson: (id) =>
      setData((d) => withAudit({ ...d, authoredLessons: d.authoredLessons.filter((l) => l.id !== id) }, "delete", "Lesson", id)),

    // ----- AI Tutor configuration -----
    tutorConfig: (subjectId) => {
      const inst = rawData.tutorConfigs.find(
        (t) => t.scope === "institution" && t.scopeId === activeInstitutionId,
      )?.patch;
      const sub = subjectId
        ? rawData.tutorConfigs.find((t) => t.scope === "subject" && t.scopeId === subjectId)?.patch
        : undefined;
      return mergeTutorConfig(inst, sub);
    },
    tutorConfigPatch: (scope, scopeId) =>
      rawData.tutorConfigs.find((t) => t.scope === scope && t.scopeId === scopeId)?.patch ?? {},
    saveTutorConfig: (scope, scopeId, patch) =>
      setData((d) => {
        const id = tutorConfigId(scope, scopeId);
        const existing = d.tutorConfigs.find((t) => t.id === id);
        const next: TutorConfigRecord = {
          id,
          scope,
          scopeId,
          patch: { ...(existing?.patch ?? {}), ...patch },
          updatedAt: new Date().toISOString(),
        };
        return withAudit(
          {
            ...d,
            tutorConfigs: existing
              ? d.tutorConfigs.map((t) => (t.id === id ? next : t))
              : [...d.tutorConfigs, next],
          },
          existing ? "update" : "create",
          "AI Tutor",
          scope === "institution"
            ? "Institution defaults"
            : d.subjects.find((s) => s.id === scopeId)?.name ?? scopeId,
        );
      }),
    resetTutorConfig: (scope, scopeId) =>
      setData((d) =>
        withAudit(
          { ...d, tutorConfigs: d.tutorConfigs.filter((t) => t.id !== tutorConfigId(scope, scopeId)) },
          "delete",
          "AI Tutor",
          scope === "institution" ? "Institution defaults" : scopeId,
        ),
      ),

    // ----- Batch content access -----
    batchAccess: (batchId, subjectId) =>
      rawData.contentAccess.find((a) => a.batchId === batchId && a.subjectId === subjectId),
    saveBatchAccess: (batchId, subjectId, patch) =>
      setData((d) => {
        const id = `${batchId}::${subjectId}`;
        const existing = d.contentAccess.find((a) => a.id === id);
        const next: BatchContentAccess = {
          id,
          batchId,
          subjectId,
          mode: "open",
          requireMaterials: true,
          requirePractice: true,
          passMark: 60,
          gateAssessments: true,
          ...(existing ?? {}),
          ...patch,
          updatedAt: new Date().toISOString(),
        };
        return withAudit(
          {
            ...d,
            contentAccess: existing
              ? d.contentAccess.map((a) => (a.id === id ? next : a))
              : [...d.contentAccess, next],
          },
          existing ? "update" : "create",
          "Content access",
          `${d.batches.find((b) => b.id === batchId)?.name ?? batchId} → ${
            d.subjects.find((s) => s.id === subjectId)?.name ?? subjectId
          } (${next.mode})`,
        );
      }),
    setTopicRelease: ({ batchId, subjectId, chapterId, topicId, open, opensAt }) =>
      setData((d) => {
        const id = `${batchId}::${subjectId}::${topicId ?? chapterId}`;
        const existing = d.topicReleases.find((r) => r.id === id);
        const next: TopicRelease = { id, batchId, subjectId, chapterId, topicId, open, opensAt };
        return {
          ...d,
          topicReleases: existing
            ? d.topicReleases.map((r) => (r.id === id ? next : r))
            : [...d.topicReleases, next],
        };
      }),
    setChapterRelease: ({ batchId, subjectId, chapterId, topicIds, open }) =>
      setData((d) => {
        const ids = new Set(topicIds.map((t) => `${batchId}::${subjectId}::${t}`));
        const kept = d.topicReleases.filter((r) => !ids.has(r.id));
        const added: TopicRelease[] = topicIds.map((topicId) => ({
          id: `${batchId}::${subjectId}::${topicId}`,
          batchId,
          subjectId,
          chapterId,
          topicId,
          open,
        }));
        return withAudit(
          { ...d, topicReleases: [...kept, ...added] },
          "update",
          "Content access",
          `${open ? "Opened" : "Closed"} ${topicIds.length} topics for ${
            d.batches.find((b) => b.id === batchId)?.name ?? batchId
          }`,
        );
      }),
    copyBatchAccess: (fromBatchId, subjectId, toBatchIds) =>
      setData((d) => {
        const source = d.contentAccess.find((a) => a.batchId === fromBatchId && a.subjectId === subjectId);
        if (!source) return d;
        const sourceReleases = d.topicReleases.filter(
          (r) => r.batchId === fromBatchId && r.subjectId === subjectId,
        );
        let contentAccess = d.contentAccess.filter(
          (a) => !(toBatchIds.includes(a.batchId) && a.subjectId === subjectId),
        );
        let topicReleases = d.topicReleases.filter(
          (r) => !(toBatchIds.includes(r.batchId) && r.subjectId === subjectId),
        );
        for (const batchId of toBatchIds) {
          contentAccess = [
            ...contentAccess,
            { ...source, id: `${batchId}::${subjectId}`, batchId, updatedAt: new Date().toISOString() },
          ];
          topicReleases = [
            ...topicReleases,
            ...sourceReleases.map((r) => ({
              ...r,
              id: `${batchId}::${subjectId}::${r.topicId ?? r.chapterId}`,
              batchId,
            })),
          ];
        }
        return withAudit(
          { ...d, contentAccess, topicReleases },
          "update",
          "Content access",
          `Copied to ${toBatchIds.length} batch${toBatchIds.length === 1 ? "" : "es"}`,
        );
      }),
    setDemoBatchId: (batchId) => setData((d) => ({ ...d, demoBatchId: batchId })),




    // ----- Assessment schedules (batch-wise) -----
    saveAssessmentSchedule: (input) =>
      setData((d) =>
        withAudit(
          input.id
            ? { ...d, assessmentSchedules: d.assessmentSchedules.map((s) => (s.id === input.id ? { ...s, ...input } : s)) }
            : {
                ...d,
                assessmentSchedules: [
                  ...d.assessmentSchedules,
                  {
                    opensAt: new Date().toISOString().slice(0, 16),
                    closesAt: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 16),
                    status: "scheduled",
                    ...input,
                    id: uid("sch"),
                  } as AssessmentSchedule,
                ],
              },
          input.id ? "update" : "create",
          "Assessment schedule",
          input.batchId,
        ),
      ),
    deleteAssessmentSchedule: (id) =>
      setData((d) =>
        withAudit({ ...d, assessmentSchedules: d.assessmentSchedules.filter((s) => s.id !== id) }, "delete", "Assessment schedule", id),
      ),

    setLessonBinding: ({ subjectId, topicId, lessonKey, published }) =>
      setData((d) => {
        const existing = d.lessonBindings.find((l) => l.topicId === topicId && l.subjectId === subjectId);
        return withAudit(
          {
            ...d,
            lessonBindings: existing
              ? d.lessonBindings.map((l) => (l.id === existing.id ? { ...l, lessonKey, published } : l))
              : [...d.lessonBindings, { id: uid("lb"), subjectId, topicId, lessonKey, published }],
          },
          "update",
          "Interactive lesson",
          `${lessonKey} → ${published ? "published" : "hidden"}`,
        );
      }),
    currentUser,
    setCurrentUserId,
    currentSemesterId,
    setCurrentSemesterId,

    updateSubject: (id, patch) =>
      setData((d) => ({ ...d, subjects: d.subjects.map((s) => (s.id === id ? { ...s, ...patch } : s)) })),
    updateAssignments: (userId, patch) =>
      setData((d) => {
        const users = d.users.map((u) => (u.id === userId ? { ...u, assignments: { ...u.assignments, ...patch } } : u));
        // Subject toggles on the staff page edit that subject's teaching team.
        let subjects = d.subjects;
        if (patch.subjectIds) {
          const before = d.users.find((u) => u.id === userId)?.assignments.subjectIds ?? [];
          const after = patch.subjectIds;
          const added = after.filter((x) => !before.includes(x));
          const removed = before.filter((x) => !after.includes(x));
          if (added.length || removed.length) {
            subjects = subjects.map((s) => {
              const team = s.facultyIds ?? (s.facultyId ? [s.facultyId] : []);
              if (added.includes(s.id) && !team.includes(userId)) {
                const next = [...team, userId];
                return { ...s, facultyIds: next, facultyId: next[0] ?? "" };
              }
              if (removed.includes(s.id) && team.includes(userId)) {
                const next = team.filter((id) => id !== userId);
                return { ...s, facultyIds: next, facultyId: next[0] ?? "" };
              }
              return s;
            });
          }
        }
        return { ...d, users, subjects };
      }),
    createCohort: ({ name, description, studentIds, kind = "custom", sectionId, subjectId }) => {
      const cohort: Cohort = {
        id: uid("coh"),
        facultyId: currentUser.id,
        name,
        description,
        kind,
        sectionId,
        subjectId,
        studentIds: [...new Set(studentIds)],
        createdAt: new Date().toISOString(),
      };
      setData((d) => ({ ...d, cohorts: [...d.cohorts, cohort] }));
      return cohort;
    },
    renameCohort: (id, name) =>
      setData((d) => ({ ...d, cohorts: d.cohorts.map((c) => (c.id === id ? { ...c, name } : c)) })),
    addStudentsToCohort: (id, studentIds) =>
      setData((d) => ({
        ...d,
        cohorts: d.cohorts.map((c) =>
          c.id === id ? { ...c, studentIds: [...new Set([...c.studentIds, ...studentIds])] } : c,
        ),
      })),
    removeStudentFromCohort: (id, studentId) =>
      setData((d) => ({
        ...d,
        cohorts: d.cohorts.map((c) =>
          c.id === id ? { ...c, studentIds: c.studentIds.filter((s) => s !== studentId) } : c,
        ),
      })),
    deleteCohort: (id) =>
      setData((d) => ({
        ...d,
        cohorts: d.cohorts.filter((c) => c.id !== id),
        cohortActions: d.cohortActions.filter((a) => a.cohortId !== id),
        cohortAssignments: d.cohortAssignments.filter((a) => a.cohortId !== id),
      })),
    addCohortAction: ({ cohortId, title, notes, dueDate }) =>
      setData((d) => ({
        ...d,
        cohortActions: [
          ...d.cohortActions,
          {
            id: uid("act"),
            cohortId,
            title,
            notes,
            dueDate,
            status: "planned",
            createdAt: new Date().toISOString(),
          },
        ],
      })),
    updateCohortAction: (id, patch) =>
      setData((d) => ({
        ...d,
        cohortActions: d.cohortActions.map((a) => (a.id === id ? { ...a, ...patch } : a)),
      })),
    deleteCohortAction: (id) =>
      setData((d) => ({ ...d, cohortActions: d.cohortActions.filter((a) => a.id !== id) })),
    createFolder: ({ name, parentId }) => {
      const folder: LibraryFolder = {
        id: uid("fld"),
        facultyId: currentUser.id,
        parentId,
        name,
        createdAt: new Date().toISOString(),
      };
      setData((d) => ({ ...d, libraryFolders: [...d.libraryFolders, folder] }));
      return folder;
    },
    renameFolder: (id, name) =>
      setData((d) => ({ ...d, libraryFolders: d.libraryFolders.map((f) => (f.id === id ? { ...f, name } : f)) })),
    deleteFolder: (id) =>
      setData((d) => {
        const toDelete = new Set<string>([id]);
        let added = true;
        while (added) {
          added = false;
          for (const f of d.libraryFolders) {
            if (f.parentId && toDelete.has(f.parentId) && !toDelete.has(f.id)) {
              toDelete.add(f.id);
              added = true;
            }
          }
        }
        return {
          ...d,
          libraryFolders: d.libraryFolders.filter((f) => !toDelete.has(f.id)),
          libraryItems: d.libraryItems.filter((it) => !it.folderId || !toDelete.has(it.folderId)),
          cohortAssignments: d.cohortAssignments.filter(
            (a) => !(a.targetType === "folder" && toDelete.has(a.targetId)),
          ),
        };
      }),
    createLibraryItem: ({ name, kind, folderId, url, notes }) => {
      const item: LibraryItem = {
        id: uid("itm"),
        facultyId: currentUser.id,
        folderId,
        name,
        kind,
        url,
        notes,
        createdAt: new Date().toISOString(),
      };
      setData((d) => ({ ...d, libraryItems: [...d.libraryItems, item] }));
      return item;
    },
    deleteLibraryItem: (id) =>
      setData((d) => ({
        ...d,
        libraryItems: d.libraryItems.filter((it) => it.id !== id),
        cohortAssignments: d.cohortAssignments.filter(
          (a) => !(a.targetType === "item" && a.targetId === id),
        ),
      })),
    assignToCohort: (cohortId, targetType, targetId) =>
      setData((d) => {
        if (d.cohortAssignments.some((a) => a.cohortId === cohortId && a.targetType === targetType && a.targetId === targetId)) {
          return d;
        }
        return {
          ...d,
          cohortAssignments: [
            ...d.cohortAssignments,
            { id: uid("asg"), cohortId, targetType, targetId, assignedAt: new Date().toISOString() },
          ],
        };
      }),
    unassignFromCohort: (assignmentId) =>
      setData((d) => ({
        ...d,
        cohortAssignments: d.cohortAssignments.filter((a) => a.id !== assignmentId),
      })),

    // ----- Operations admin -----
    resetDemoData,
    saveSchool: ({ id, name, code, description, deanId, deanIds, campusId }) =>
      setData((d) => {
        // An institute always sits on a campus: the one picked, else the
        // filtered campus, else the partner's first (Main) campus.
        const partnerCampuses = d.campuses.filter((c) => c.institutionId === activeInstitutionId);
        const fallbackCampusId = effectiveCampusId ?? partnerCampuses[0]?.id;
        const selectedDeanIds = deanIds === undefined
          ? (deanId === undefined ? undefined : deanId ? [deanId] : [])
          : [...new Set(deanIds.filter(Boolean))];
        if (id) {
          const currentSchool = d.schools.find((school) => school.id === id);
          const previousDeanIds = new Set(currentSchool ? schoolDeanIds(currentSchool) : []);
          return withAudit(
            {
              ...d,
              schools: d.schools.map((s) =>
                s.id === id
                  ? {
                      ...s,
                      name,
                      code: code?.trim() || undefined,
                      description: description?.trim() || undefined,
                      campusId: campusId ?? s.campusId ?? fallbackCampusId,
                       ...(selectedDeanIds === undefined
                        ? {}
                         : { deanId: selectedDeanIds[0], deanIds: selectedDeanIds }),
                    }
                  : s,
              ),
              users: selectedDeanIds === undefined
                ? d.users
                : d.users.map((u) => {
                    const selected = selectedDeanIds.includes(u.id);
                    const wasDean = previousDeanIds.has(u.id);
                    if (!selected && !wasDean) return u;
                    return {
                      ...u,
                      ...(selected ? { role: "dean" as Role } : {}),
                      assignments: {
                        ...u.assignments,
                        schoolIds: selected
                          ? [...new Set([...(u.assignments.schoolIds ?? []), id])]
                          : (u.assignments.schoolIds ?? []).filter((schoolId) => schoolId !== id),
                      },
                    };
                  }),
            },
            "update",
            "Institute",
            name,
          );
        }
        const newId = uid("sch");
        return withAudit(
          {
            ...d,
            schools: [
              ...d.schools,
              {
                id: newId,
                name,
                code: code?.trim() || undefined,
                description: description?.trim() || undefined,
                campusId: campusId ?? fallbackCampusId,
                deanId: selectedDeanIds?.[0],
                deanIds: selectedDeanIds ?? [],
              },
            ],
            ownership: { ...d.ownership, [newId]: activeInstitutionId },
            users: selectedDeanIds === undefined
              ? d.users
              : d.users.map((u) => selectedDeanIds.includes(u.id)
                ? {
                    ...u,
                    role: "dean" as Role,
                    assignments: {
                      ...u.assignments,
                      schoolIds: [...new Set([...(u.assignments.schoolIds ?? []), newId])],
                    },
                  }
                : u),
          },
          "create",
          "Institute",
          name,
        );
      }),
    setCampusActive: (id, on) =>
      setData((d) => withAudit(
        { ...d, campuses: d.campuses.map((c) => (c.id === id ? { ...c, active: on } : c)) },
        "update", "Campus", `${d.campuses.find((c) => c.id === id)?.name ?? id} ${on ? "activated" : "deactivated"}`,
      )),
    setSchoolActive: (id, on) =>
      setData((d) => withAudit(
        { ...d, schools: d.schools.map((x) => (x.id === id ? { ...x, active: on } : x)) },
        "update", "Institute", `${d.schools.find((x) => x.id === id)?.name ?? id} ${on ? "activated" : "deactivated"}`,
      )),
    saveCampus: ({ id, name, code, city, contactEmail }) =>
      setData((d) => {
        const partner = d.institutions.find((i) => i.id === activeInstitutionId);
        const fullCode = buildCampusCode(partner?.code ?? partner?.shortName ?? "PTR", code ?? name);
        if (id) {
          return withAudit(
            {
              ...d,
              campuses: d.campuses.map((c) =>
                c.id === id
                  ? { ...c, name, code: fullCode, city: city?.trim() || undefined, contactEmail: contactEmail?.trim() || undefined }
                  : c,
              ),
            },
            "update",
            "Campus",
            `${name} (${fullCode})`,
          );
        }
        return withAudit(
          {
            ...d,
            campuses: [
              ...d.campuses,
              {
                id: uid("cam"),
                institutionId: activeInstitutionId,
                name,
                code: fullCode,
                city: city?.trim() || undefined,
                contactEmail: contactEmail?.trim() || undefined,
              },
            ],
          },
          "create",
          "Campus",
          `${name} (${fullCode})`,
        );
      }),
    deleteCampus: (id) =>
      setData((d) => {
        const report = describeDeletion(d, "campus", id);
        if (report.blocked) return d;
        return withAudit(
          {
            ...d,
            campuses: d.campuses.filter((c) => c.id !== id),
            campusTerms: (d.campusTerms ?? []).filter((t) => t.campusId !== id),
          },
          "delete",
          "Campus",
          deletionAuditDetail(report),
        );
      }),

    deleteSchool: (id) =>
      setData((d) => {
        const report = describeDeletion(d, "school", id);
        if (report.blocked) return d;
        return withAudit(
          {
            ...d,
            schools: d.schools.filter((s) => s.id !== id),
            // Staff keep their account; the link to this institute is cleared.
            users: d.users.map((u) =>
              (u.assignments.schoolIds ?? []).includes(id)
                ? { ...u, assignments: { ...u.assignments, schoolIds: (u.assignments.schoolIds ?? []).filter((x) => x !== id) } }
                : u,
            ),
          },
          "delete",
          "Institute",
          deletionAuditDetail(report),
        );
      }),
    saveDepartment: ({ id, name, schoolId }) =>
      setData((d) =>
        withAudit(
          id
            ? { ...d, departments: d.departments.map((x) => (x.id === id ? { ...x, name, schoolId } : x)) }
            : { ...d, departments: [...d.departments, { id: uid("dep"), name, schoolId }] },
          id ? "update" : "create",
          "Department",
          name,
        ),
      ),
    deleteDepartment: (id) =>
      setData((d) => {
        const report = describeDeletion(d, "department", id);
        if (report.blocked) return d;
        return withAudit(
          {
            ...d,
            departments: d.departments.filter((x) => x.id !== id),
            users: d.users.map((u) =>
              (u.assignments.departmentIds ?? []).includes(id)
                ? { ...u, assignments: { ...u.assignments, departmentIds: (u.assignments.departmentIds ?? []).filter((x) => x !== id) } }
                : u,
            ),
          },
          "delete",
          "Department",
          deletionAuditDetail(report),
        );
      }),
    setDepartmentHod: (departmentId, userId) =>
      setData((d) => {
        const dept = d.departments.find((x) => x.id === departmentId);
        if (!dept) return d;
        return withAudit(
          {
            ...d,
            departments: d.departments.map((x) =>
              x.id === departmentId ? { ...x, hodId: userId ?? undefined } : x,
            ),
            users: d.users.map((u) =>
              u.id === userId
                ? {
                    ...u,
                    role: "hod" as Role,
                    assignments: {
                      ...u.assignments,
                      departmentIds: [...new Set([...(u.assignments.departmentIds ?? []), departmentId])],
                    },
                  }
                : u,
            ),
          },
          "update",
          "Department",
          `${dept.name} — HoD ${userId ? (d.users.find((u) => u.id === userId)?.name ?? "set") : "cleared"}`,
        );
      }),
    setSchoolDean: (schoolId, userId) =>
      setData((d) => {
        const school = d.schools.find((x) => x.id === schoolId);
        if (!school) return d;
        const next = userId ? [userId, ...schoolDeanIds(school).filter((x) => x !== userId)] : [];
        return withAudit(
          {
            ...d,
            schools: d.schools.map((x) =>
              x.id === schoolId ? { ...x, deanIds: next, deanId: next[0] } : x,
            ),
            users: d.users.map((u) =>
              u.id === userId
                ? {
                    ...u,
                    role: "dean" as Role,
                    assignments: {
                      ...u.assignments,
                      schoolIds: [...new Set([...(u.assignments.schoolIds ?? []), schoolId])],
                    },
                  }
                : u,
            ),
          },
          "update",
          "Institute",
          `${school.name} — Dean ${userId ? (d.users.find((u) => u.id === userId)?.name ?? "set") : "cleared"}`,
        );
      }),
    addSchoolDean: (schoolId, userId) =>
      setData((d) => {
        const school = d.schools.find((x) => x.id === schoolId);
        if (!school || !userId) return d;
        const next = [...new Set([...schoolDeanIds(school), userId])];
        return withAudit(
          {
            ...d,
            schools: d.schools.map((x) =>
              x.id === schoolId ? { ...x, deanIds: next, deanId: next[0] } : x,
            ),
            users: d.users.map((u) =>
              u.id === userId
                ? {
                    ...u,
                    role: "dean" as Role,
                    assignments: {
                      ...u.assignments,
                      schoolIds: [...new Set([...(u.assignments.schoolIds ?? []), schoolId])],
                    },
                  }
                : u,
            ),
          },
          "update",
          "Institute",
          `${school.name} — Dean added: ${d.users.find((u) => u.id === userId)?.name ?? userId}`,
        );
      }),
    removeSchoolDean: (schoolId, userId) =>
      setData((d) => {
        const school = d.schools.find((x) => x.id === schoolId);
        if (!school) return d;
        const next = schoolDeanIds(school).filter((x) => x !== userId);
        return withAudit(
          {
            ...d,
            schools: d.schools.map((x) =>
              x.id === schoolId ? { ...x, deanIds: next, deanId: next[0] } : x,
            ),
            // The person stays in the directory; only their reach into this institute goes.
            users: d.users.map((u) =>
              u.id === userId
                ? {
                    ...u,
                    assignments: {
                      ...u.assignments,
                      schoolIds: (u.assignments.schoolIds ?? []).filter((s) => s !== schoolId),
                    },
                  }
                : u,
            ),
          },
          "update",
          "Institute",
          `${school.name} — Dean removed: ${d.users.find((u) => u.id === userId)?.name ?? userId}`,
        );
      }),
    bulkAssign: (edits) =>
      setData((d) => {
        const byId = new Map(edits.map((e) => [e.subjectId, e]));
        const subjects = d.subjects.map((s) => {
          const e = byId.get(s.id);
          if (!e || (!e.addFacultyIds?.length && !e.removeFacultyIds?.length)) return s;
          const current = s.facultyIds ?? (s.facultyId ? [s.facultyId] : []);
          const next = [
            ...current.filter((id) => !e.removeFacultyIds?.includes(id)),
            ...(e.addFacultyIds ?? []).filter((id) => !current.includes(id)),
          ];
          return { ...s, facultyIds: next, facultyId: next[0] ?? "" };
        });
        const users = d.users.map((u) => {
          let subjectIds = u.assignments.subjectIds ?? [];
          let touched = false;
          for (const e of edits) {
            if (e.addFacultyIds?.includes(u.id) && !subjectIds.includes(e.subjectId)) {
              subjectIds = [...subjectIds, e.subjectId];
              touched = true;
            }
            if (e.removeFacultyIds?.includes(u.id) && subjectIds.includes(e.subjectId)) {
              subjectIds = subjectIds.filter((x) => x !== e.subjectId);
              touched = true;
            }
          }
          return touched ? { ...u, assignments: { ...u.assignments, subjectIds } } : u;
        });
        const batches = d.batches.map((b) => {
          let ids = b.subjectIds;
          let touched = false;
          for (const e of edits) {
            if (e.addBatchIds?.includes(b.id) && !ids.includes(e.subjectId)) {
              ids = [...ids, e.subjectId];
              touched = true;
            }
            if (e.removeBatchIds?.includes(b.id) && ids.includes(e.subjectId)) {
              ids = ids.filter((x) => x !== e.subjectId);
              touched = true;
            }
          }
          return touched ? { ...b, subjectIds: ids } : b;
        });
        const memberOf = new Map<string, Set<string>>();
        batches.forEach((b) => b.studentIds.forEach((sid) => {
          const set = memberOf.get(sid) ?? new Set<string>();
          b.subjectIds.forEach((x) => set.add(x));
          memberOf.set(sid, set);
        }));
        const students = d.students.map((s) => {
          const want = memberOf.get(s.id);
          if (!want) return s;
          const merged = [...new Set([...s.enrolledSubjectIds.filter((x) => {
            // drop only subjects that were explicitly unassigned from their batch
            return !edits.some((e) => e.subjectId === x && e.removeBatchIds?.length && !want.has(x));
          }), ...want])];
          return merged.length === s.enrolledSubjectIds.length &&
            merged.every((x) => s.enrolledSubjectIds.includes(x))
            ? s
            : { ...s, enrolledSubjectIds: merged };
        });
        const subjectBatchTeaching = d.subjectBatchTeaching.filter(
          (t) => !edits.some((e) => e.subjectId === t.subjectId && e.removeBatchIds?.includes(t.batchId)),
        );
        return withAudit(
          { ...d, subjects, users, batches, students, subjectBatchTeaching },
          "update",
          "Assignments",
          `${edits.length} subject${edits.length === 1 ? "" : "s"} updated in bulk`,
        );
      }),
    bulkImportSetup: (payload, auditLabel) =>
      new Promise<BulkSetupOutcome>((resolve) => {
        const outcome: BulkSetupOutcome = { created: {}, updated: {}, links: 0 };
        setData((d) => {
          // Counters live in locals so a double-invoked updater (StrictMode)
          // still reports the same numbers.
          const created: Record<string, number> = {};
          const updated: Record<string, number> = {};
          let links = 0;
          const bump = (m: Record<string, number>, k: string) => { m[k] = (m[k] ?? 0) + 1; };

          const ownership = { ...d.ownership };
          const own = (id: string) => { ownership[id] = activeInstitutionId; };

          let campuses = [...d.campuses];
          let schools = [...d.schools];
          let departments = [...d.departments];
          let programs = [...d.programs];
          let batches = [...d.batches];
          const sections = [...d.sections];
          let subjects = [...d.subjects];
          let users = [...d.users];
          let subjectBatchTeaching = [...d.subjectBatchTeaching];
          let semesters = [...d.semesters];
          let campusTerms = [...(d.campusTerms ?? [])];
          let instituteTerms = [...(d.instituteTerms ?? [])];

          const partnerCode = d.institutions.find((i) => i.id === activeInstitutionId)?.code ?? "";
          const campusByKey = new Map<string, string>();
          campuses
            .filter((c) => c.institutionId === activeInstitutionId)
            .forEach((c) => {
              campusByKey.set(normalizeKey(c.name), c.id);
              if (c.code) campusByKey.set(normalizeKey(c.code), c.id);
            });
          /** Campus rows/columns resolve by name or code; unknown names are created. */
          const ensureCampus = (nameOrCode?: string, code?: string, extra?: { city?: string; contactEmail?: string }): string => {
            const key = normalizeKey(nameOrCode ?? "");
            const codeKey = normalizeKey(code ?? "");
            const hit = campusByKey.get(key) ?? (codeKey ? campusByKey.get(codeKey) : undefined);
            if (hit) return hit;
            if (!key) return campuses.find((c) => c.institutionId === activeInstitutionId)?.id ?? "";
            const id = uid("cam");
            campuses = [...campuses, {
              id,
              institutionId: activeInstitutionId,
              name: (nameOrCode ?? "").trim(),
              code: buildCampusCode(partnerCode, code || nameOrCode || ""),
              city: extra?.city?.trim() || undefined,
              contactEmail: extra?.contactEmail?.trim() || undefined,
            }];
            campusByKey.set(key, id);
            if (codeKey) campusByKey.set(codeKey, id);
            bump(created, "campuses");
            return id;
          };

          const schoolByKey = new Map(schools.map((x) => [normalizeKey(x.name), x.id]));
          const deptByKey = new Map(departments.map((x) => [normalizeKey(x.name), x.id]));
          const programByKey = new Map<string, string>();
          programs.forEach((p) => {
            programByKey.set(normalizeKey(p.code), p.id);
            programByKey.set(normalizeKey(p.name), p.id);
          });
          const batchByKey = new Map(batches.map((x) => [normalizeKey(x.name), x.id]));
          const subjectByCode = new Map(subjects.map((s) => [normalizeKey(s.code), s.id]));
          const userByEmail = new Map(users.map((u) => [normalizeKey(u.email), u.id]));

          const ensureSchool = (name?: string): string => {
            const key = normalizeKey(name ?? "");
            if (!key) return schools[0]?.id ?? "";
            const hit = schoolByKey.get(key);
            if (hit) return hit;
            const id = uid("sch");
            schools = [...schools, { id, name: (name ?? "").trim(), campusId: ensureCampus() || undefined }];
            schoolByKey.set(key, id);
            own(id);
            bump(created, "schools");
            return id;
          };
          const ensureDept = (name?: string, school?: string): string => {
            const key = normalizeKey(name ?? "");
            if (!key) return departments[0]?.id ?? "";
            const hit = deptByKey.get(key);
            if (hit) return hit;
            const id = uid("dep");
            departments = [...departments, { id, name: (name ?? "").trim(), schoolId: ensureSchool(school) }];
            deptByKey.set(key, id);
            own(id);
            bump(created, "departments");
            return id;
          };
          const ensureBatch = (name?: string, deptId?: string, year?: number, kind?: BatchKind, semesterIds?: string[], programId?: string): string => {
            const key = normalizeKey(name ?? "");
            if (!key) return "";
            const hit = batchByKey.get(key);
            if (hit) return hit;
            const id = uid("bat");
            batches = [...batches, {
              id, name: (name ?? "").trim(), year: year ?? new Date().getFullYear(),
              departmentId: deptId ?? departments[0]?.id ?? "", programId, studentIds: [], subjectIds: [],
              kind: kind ?? "core",
              semesterIds: semesterIds?.length ? semesterIds : [activeSemesterId(d)],
            }];
            batchByKey.set(key, id);
            own(id);
            bump(created, "batches");
            return id;
          };
          const ensureUser = (email?: string, name?: string, role: Role = "faculty"): string => {
            const key = normalizeKey(email ?? "");
            if (!key) return "";
            const hit = userByEmail.get(key);
            if (hit) return hit;
            const id = uid("usr");
            users = [...users, { id, name: (name ?? email ?? "").trim(), email: (email ?? "").trim(), role, assignments: {} }];
            userByEmail.set(key, id);
            own(id);
            bump(created, "faculty");
            return id;
          };

          (payload.campuses ?? []).forEach((r) => {
            const key = normalizeKey(r.name);
            const existing = campusByKey.get(key) ?? (r.code ? campusByKey.get(normalizeKey(r.code)) : undefined);
            if (!existing) {
              ensureCampus(r.name, r.code, { city: r.city, contactEmail: r.contactEmail });
              return;
            }
            campuses = campuses.map((c) =>
              c.id === existing
                ? {
                    ...c,
                    name: r.name.trim() || c.name,
                    code: r.code ? buildCampusCode(partnerCode, r.code) : c.code,
                    city: r.city?.trim() || c.city,
                    contactEmail: r.contactEmail?.trim() || c.contactEmail,
                  }
                : c,
            );
            bump(updated, "campuses");
          });

          // Terms: one row per term per campus, carrying that campus's dates.
          (payload.terms ?? []).forEach((r) => {
            const key = normalizeKey(r.label ?? r.code ?? "");
            if (!key) return;
            let term = semesters.find(
              (s) => normalizeKey(s.label) === key || (r.code && normalizeKey(s.code) === normalizeKey(r.code)),
            );
            if (!term) {
              term = {
                id: uid("sem"),
                label: (r.label ?? r.code ?? "").trim(),
                code: (r.code ?? r.label ?? "").trim(),
                startDate: r.startDate ?? "",
                endDate: r.endDate ?? "",
                isCurrent: false,
              };
              semesters = [...semesters, term];
              bump(created, "terms");
            } else {
              bump(updated, "terms");
            }
            const campusId = ensureCampus(r.campus, r.campusCode);
            if (!campusId) return;
            const isCurrent = ["yes", "true", "y", "active", "1"].includes(normalizeKey(String(r.active ?? "")));
            const schoolId = r.school ? schoolByKey.get(normalizeKey(r.school)) : undefined;
            if (schoolId) {
              const existingInstituteRow = instituteTerms.find((t) => t.schoolId === schoolId && t.semesterId === term.id);
              const instituteRow: InstituteTerm = {
                id: existingInstituteRow?.id ?? uid("it"), schoolId, semesterId: term.id,
                startDate: (r.startDate ?? existingInstituteRow?.startDate ?? "").trim(),
                endDate: (r.endDate ?? existingInstituteRow?.endDate ?? "").trim(),
                isCurrent: isCurrent || (existingInstituteRow?.isCurrent ?? false),
              };
              instituteTerms = [
                ...instituteTerms.filter((t) => t.id !== instituteRow.id).map((t) => isCurrent && t.schoolId === schoolId ? { ...t, isCurrent: false } : t),
                instituteRow,
              ];
              return;
            }
            const existingRow = campusTerms.find((t) => t.campusId === campusId && t.semesterId === term!.id);
            const row: CampusTerm = {
              id: existingRow?.id ?? uid("ct"),
              campusId,
              semesterId: term.id,
              startDate: (r.startDate ?? existingRow?.startDate ?? "").trim(),
              endDate: (r.endDate ?? existingRow?.endDate ?? "").trim(),
              isCurrent: isCurrent || (existingRow?.isCurrent ?? false),
            };
            campusTerms = [
              // Only one term can be active on a campus, so setting one clears the rest.
              ...campusTerms
                .filter((t) => t.id !== row.id)
                .map((t) => (isCurrent && t.campusId === campusId ? { ...t, isCurrent: false } : t)),
              row,
            ];
          });

          (payload.schools ?? []).forEach((r) => {
            const existingId = schoolByKey.get(normalizeKey(r.name));
            const id = existingId ?? ensureSchool(r.name);
            const deanId = r.dean ? userByEmail.get(normalizeKey(r.dean)) : undefined;
            const campusId = r.campus ? ensureCampus(r.campus) : undefined;
            schools = schools.map((x) =>
              x.id === id
                ? {
                    ...x,
                    name: r.name.trim(),
                    code: r.code?.trim() || x.code,
                    campusId: campusId || x.campusId,
                    description: r.description?.trim() || x.description,
                    deanIds: deanId ? [...new Set([...schoolDeanIds(x), deanId])] : schoolDeanIds(x),
                    deanId: deanId ?? x.deanId,
                  }
                : x,
            );
            if (existingId) bump(updated, "schools");
          });

          const pendingHods: { depId: string; email: string }[] = [];
          (payload.departments ?? []).forEach((r) => {
            const key = normalizeKey(r.name);
            const existing = deptByKey.get(key);
            const depId = existing ?? ensureDept(r.name, r.school);
            if (existing && r.school) {
              const schoolId = ensureSchool(r.school);
              departments = departments.map((x) => (x.id === existing ? { ...x, schoolId } : x));
              bump(updated, "departments");
            }
            // Naming an HoD here is what makes that person a head of department.
            // Applied after the Faculty sheet so the person can be created in the same file.
            if (r.hod !== undefined) pendingHods.push({ depId, email: r.hod.trim() });
          });

          (payload.programs ?? []).forEach((r) => {
            const departmentId = ensureDept(r.department);
            const degreeType = (["UG", "PG", "Diploma", "PhD"].find(
              (t) => normalizeKey(t) === normalizeKey(String(r.degreeType ?? "UG")),
            ) ?? "UG") as Program["degreeType"];
            const schoolId = ensureSchool(r.school) || departments.find((x) => x.id === departmentId)?.schoolId || "";
            const patch = {
              name: r.name.trim(), code: r.code.trim(), schoolId, departmentId, degreeType,
              durationYears: Number(r.durationYears) || 4,
              totalCredits: Number(r.totalCredits) || 160,
            };
            const existing = programByKey.get(normalizeKey(r.code));
            if (existing) {
              programs = programs.map((p) => (p.id === existing ? { ...p, ...patch } : p));
              bump(updated, "programs");
              return;
            }
            const id = uid("prog");
            programs = [...programs, { id, institutionId: activeInstitutionId, ...patch }];
            programByKey.set(normalizeKey(r.code), id);
            programByKey.set(normalizeKey(r.name), id);
            own(id);
            bump(created, "programs");
          });

          (payload.batches ?? []).forEach((r) => {
            const deptId = ensureDept(r.department);
            const year = Number(r.year) || new Date().getFullYear();
            const kindKey = normalizeKey(r.kind ?? "");
            const kind = (BATCH_KINDS.find((k) => normalizeKey(k.label) === kindKey || k.value === kindKey)?.value) as BatchKind | undefined;
            // Match the term by its label or code; blank means the active term.
            const termKeys = (r.terms ?? r.term ?? "").split(/[;|]/).map(normalizeKey).filter(Boolean);
            const semesterIds = termKeys.length
              ? termKeys.map((key) => semesters.find((s) => normalizeKey(s.label) === key || normalizeKey(s.code) === key)?.id).filter((id): id is string => Boolean(id))
              : [activeSemesterId(d)];
            const programId = r.program ? programByKey.get(normalizeKey(r.program)) : undefined;
            const existing = batchByKey.get(normalizeKey(r.name));
            if (existing) {
              batches = batches.map((b) =>
                b.id === existing
                  ? { ...b, departmentId: deptId, programId, year, kind: kind ?? b.kind ?? "core", semesterIds: semesterIds.length ? semesterIds : batchTermIds(d, b) }
                  : b,
              );
              bump(updated, "batches");
              return;
            }
            ensureBatch(r.name, deptId, year, kind, semesterIds, programId);
          });

          (payload.subjects ?? []).forEach((r) => {
            const departmentId = ensureDept(r.department);
            const facultyIds = (r.facultyEmail ?? "")
              .split(/[;,|]/)
              .map((s) => s.trim())
              .filter(Boolean)
              .map((em) => ensureUser(em));
            const semester = Number(r.semester) || 1;
            const existing = subjectByCode.get(normalizeKey(r.code));
            if (existing) {
              subjects = subjects.map((s) => {
                if (s.id !== existing) return s;
                const team = [...new Set([...(s.facultyIds ?? (s.facultyId ? [s.facultyId] : [])), ...facultyIds])];
                return { ...s, name: r.name.trim(), departmentId, semester, facultyIds: team, facultyId: team[0] ?? "" };
              });
              bump(updated, "subjects");
              return;
            }
            const id = uid("sub");
            subjects = [...subjects, {
              id, code: r.code.trim(), name: r.name.trim(), departmentId, semester,
              facultyIds: facultyIds, facultyId: facultyIds[0] ?? "",
            }];
            subjectByCode.set(normalizeKey(r.code), id);
            own(id);
            bump(created, "subjects");
          });

          (payload.faculty ?? []).forEach((r) => {
            // The Role column is informational only: roles follow the HoD / Dean
            // posts set on the Departments and Institutes sheets, never an upload here.
            const existingUser = users.find((u) => normalizeKey(u.email) === normalizeKey(r.email));
            const role: Role = existingUser?.role ?? "faculty";
            // A person can be listed under several institutes, separated by ; or |.
            const schoolNames = (r.school ?? "")
              .split(/[;|]/).map((s) => s.trim()).filter(Boolean);
            const schoolIds = schoolNames.map((n) => ensureSchool(n));
            // Campuses named on the row, plus the campuses of the listed institutes.
            const campusIds = [
              ...new Set([
                ...((r as { campuses?: string }).campuses ?? "")
                  .split(/[;|]/).map((s) => s.trim()).filter(Boolean)
                  .map((n) => campuses.find((c) => normalizeKey(c.name) === normalizeKey(n) || normalizeKey(c.code) === normalizeKey(n))?.id)
                  .filter((x): x is string => Boolean(x)),
                ...schoolIds
                  .map((sid) => schools.find((x) => x.id === sid)?.campusId)
                  .filter((x): x is string => Boolean(x)),
              ]),
            ];
            const deptIds = (r.departments ?? "")
              .split(/[;,|]/).map((s) => s.trim()).filter(Boolean)
              .map((n) => ensureDept(n, schoolNames[0]));
            const subjectIds = (r.subjects ?? "")
              .split(/[;,|]/).map((s) => s.trim()).filter(Boolean)
              .map((c) => subjectByCode.get(normalizeKey(c)))
              .filter((x): x is string => Boolean(x));
            const id = ensureUser(r.email, r.name, role);
            const existed = users.find((u) => u.id === id);
            const isNew = created["faculty"] !== undefined && existed && normalizeKey(existed.name) === normalizeKey(r.name);
            users = users.map((u) =>
              u.id === id
                ? {
                    ...u,
                    name: r.name.trim(),
                    role,
                    designation: r.designation?.trim() || u.designation,
                    assignments: {
                      campusIds: [...new Set([...(u.assignments.campusIds ?? []), ...campusIds])],
                      schoolIds: [...new Set([...(u.assignments.schoolIds ?? []), ...schoolIds])],
                      departmentIds: [...new Set([...(u.assignments.departmentIds ?? []), ...deptIds])],
                      subjectIds: [...new Set([...(u.assignments.subjectIds ?? []), ...subjectIds])],
                    },
                  }
                : u,
            );
            if (!isNew) bump(updated, "faculty");
            subjectIds.forEach((sid) => {
              subjects = subjects.map((s) => {
                if (s.id !== sid) return s;
                const team = s.facultyIds ?? (s.facultyId ? [s.facultyId] : []);
                if (team.includes(id)) return s;
                const next = [...team, id];
                return { ...s, facultyIds: next, facultyId: next[0] ?? "" };
              });
            });
          });

          // Heads of department, resolved once every staff row exists.
          pendingHods.forEach(({ depId, email }) => {
            const hodId = email ? userByEmail.get(normalizeKey(email)) : undefined;
            if (email && !hodId) return;
            departments = departments.map((x) => (x.id === depId ? { ...x, hodId } : x));
            if (hodId) {
              users = users.map((u) =>
                u.id === hodId
                  ? {
                      ...u,
                      role: "hod" as Role,
                      assignments: {
                        ...u.assignments,
                        departmentIds: [...new Set([...(u.assignments.departmentIds ?? []), depId])],
                      },
                    }
                  : u,
              );
            }
          });

          (payload.assignments ?? []).forEach((r) => {
            const subjectId = subjectByCode.get(normalizeKey(r.subjectCode));
            if (!subjectId) return;
            const facultyIds = (r.facultyEmail ?? "")
              .split(/[;,|]/)
              .map((s) => userByEmail.get(normalizeKey(s)))
              .filter((x): x is string => Boolean(x));
            const batchId = r.batch ? batchByKey.get(normalizeKey(r.batch)) : undefined;

            if (facultyIds.length > 0) {
              users = users.map((u) =>
                facultyIds.includes(u.id)
                  ? {
                      ...u,
                      assignments: {
                        ...u.assignments,
                        subjectIds: [...new Set([...(u.assignments.subjectIds ?? []), subjectId])],
                      },
                    }
                  : u,
              );
              if (batchId) {
                // A row naming both a batch and teachers is a per-batch override,
                // not a change to the subject-wide team.
                const existing = subjectBatchTeaching.find((t) => t.subjectId === subjectId && t.batchId === batchId);
                subjectBatchTeaching = existing
                  ? subjectBatchTeaching.map((t) =>
                      t === existing ? { ...t, facultyIds: [...new Set([...t.facultyIds, ...facultyIds])] } : t,
                    )
                  : [...subjectBatchTeaching, { id: uid("sbt"), subjectId, batchId, facultyIds: [...new Set(facultyIds)] }];
              } else {
                subjects = subjects.map((s) => {
                  if (s.id !== subjectId) return s;
                  const team = [...new Set([...(s.facultyIds ?? (s.facultyId ? [s.facultyId] : [])), ...facultyIds])];
                  return { ...s, facultyIds: team, facultyId: team[0] ?? "" };
                });
              }
              links++;
            }
            if (batchId) {
              batches = batches.map((b) =>
                b.id === batchId ? { ...b, subjectIds: [...new Set([...b.subjectIds, subjectId])] } : b,
              );
              links++;
            }
          });

          // Students inherit the subject list of every batch they belong to.
          const wanted = new Map<string, Set<string>>();
          batches.forEach((b) => b.studentIds.forEach((sid) => {
            const set = wanted.get(sid) ?? new Set<string>();
            b.subjectIds.forEach((x) => set.add(x));
            wanted.set(sid, set);
          }));
          const students = d.students.map((s) => {
            const want = wanted.get(s.id);
            if (!want || [...want].every((x) => s.enrolledSubjectIds.includes(x))) return s;
            return { ...s, enrolledSubjectIds: [...new Set([...s.enrolledSubjectIds, ...want])] };
          });

          outcome.created = created;
          outcome.updated = updated;
          outcome.links = links;

          const total = Object.values(created).reduce((a, b) => a + b, 0);
          return withAudit(
            { ...d, campuses, semesters, campusTerms, instituteTerms, schools, departments, programs, batches, sections, subjects, users, students, subjectBatchTeaching, ownership },
            "create",
            "Bulk setup",
            auditLabel ?? `${total} records created, ${links} links`,
          );
        });
        setTimeout(() => resolve(outcome), 0);
      }),
    saveFaculty: ({ id, name, email, role, designation, assignments }) =>
      setData((d) => {
        const newId = id ?? uid("usr");
        const scope = assignments
          ? ` · ${(assignments.schoolIds ?? []).length} institute(s), ${(assignments.departmentIds ?? []).length} department(s)`
          : "";
        return withAudit(
          id
            ? {
                ...d,
                users: d.users.map((u) =>
                  u.id === id
                    ? { ...u, name, email, role, designation, assignments: assignments ?? u.assignments }
                    : u,
                ),
              }
            : {
                ...d,
                users: [...d.users, { id: newId, name, email, role, designation, assignments: assignments ?? {} }],
                ownership: { ...d.ownership, [newId]: activeInstitutionId },
              },
          id ? "update" : "create",
          role === "faculty" ? "Faculty" : role === "hod" ? "HoD" : "Dean",
          `${name}${scope}`,
        );
      }),
    deleteFaculty: (id) =>
      setData((d) => {
        const report = describeDeletion(d, "faculty", id);
        if (report.blocked) return d;
        // Remove every trace of the person: subject teams, per-batch teaching
        // rows, HoD/dean roles. Otherwise dangling ids keep occupying slots.
        const subjects = d.subjects.map((s) =>
          s.facultyIds.includes(id)
            ? (() => {
                const team = s.facultyIds.filter((f) => f !== id);
                return { ...s, facultyIds: team, facultyId: team[0] ?? "" };
              })()
            : s,
        );
        const subjectBatchTeaching = d.subjectBatchTeaching
          .map((t) => (t.facultyIds.includes(id) ? { ...t, facultyIds: t.facultyIds.filter((f) => f !== id) } : t))
          .filter((t) => t.facultyIds.length > 0);
        return withAudit(
          {
            ...d,
            users: d.users.filter((u) => u.id !== id),
            subjects,
            subjectBatchTeaching,
            departments: d.departments.map((x) => (x.hodId === id ? { ...x, hodId: undefined } : x)),
            schools: d.schools.map((s) => {
              const deans = schoolDeanIds(s).filter((x) => x !== id);
              return { ...s, deanIds: deans, deanId: deans[0] };
            }),
          },
          "delete",
          "User",
          deletionAuditDetail(report),
        );
      }),
    saveSubject: ({ id, code, name, departmentId, programId, semesterId, facultyId, facultyIds, semester, copyFromId }) =>
      setData((d) => {
        const teamFor = (s?: Subject) => {
          const base = facultyIds ?? s?.facultyIds ?? (facultyId !== undefined ? (facultyId ? [facultyId] : []) : []);
          return [...new Set(base)];
        };
        const teams = new Map<string, string[]>();
        if (id) {
          const existing = d.subjects.find((s) => s.id === id);
          teams.set(id, teamFor(existing));
        } else {
          teams.set("new", teamFor());
        }
        const touchedTeams = teams;
        let newSubjectId: string | undefined;
        const subjects = id
          ? d.subjects.map((s) =>
              s.id === id
                ? {
                    ...s,
                    code,
                    name,
                    departmentId,
                    facultyIds: touchedTeams.get(id)!,
                    facultyId: touchedTeams.get(id)![0] ?? "",
                    semester: semester ?? s.semester,
                    programId: programId !== undefined ? programId : s.programId,
                    semesterId: semesterId !== undefined ? semesterId : s.semesterId,
                  }
                : s,
            )
          : (() => {
              const team = touchedTeams.get("new")!;
              newSubjectId = uid("sub");
              return [
                ...d.subjects,
                { id: newSubjectId, code, name, departmentId, programId, semesterId, facultyIds: team, facultyId: team[0] ?? "", semester: semester ?? 1 },
              ];
            })();
        // Optionally clone the chapters, topics and materials of an existing subject.
        let chapters = d.chapters;
        let topics = d.topics;
        let contentMaterials = d.contentMaterials;
        if (!id && copyFromId && newSubjectId) {
          const srcChapters = d.chapters.filter((c) => c.subjectId === copyFromId);
          const chapterIdMap = new Map<string, string>();
          const topicIdMap = new Map<string, string>();
          const newChapters = srcChapters.map((c) => {
            const cid = uid("ch");
            chapterIdMap.set(c.id, cid);
            return { ...c, id: cid, subjectId: newSubjectId! };
          });
          const srcChapterIds = new Set(srcChapters.map((c) => c.id));
          const newTopics = d.topics
            .filter((t) => srcChapterIds.has(t.chapterId))
            .map((t) => {
              const tid = uid("top");
              topicIdMap.set(t.id, tid);
              return { ...t, id: tid, chapterId: chapterIdMap.get(t.chapterId)! };
            });
          const newMaterials = d.contentMaterials
            .filter((m) => m.subjectId === copyFromId)
            .map((m) => ({
              ...m,
              id: uid("mat"),
              subjectId: newSubjectId!,
              chapterId: m.chapterId ? chapterIdMap.get(m.chapterId) : undefined,
              topicId: m.topicId ? topicIdMap.get(m.topicId) : undefined,
              updatedAt: new Date().toISOString(),
            }));
          chapters = [...chapters, ...newChapters];
          topics = [...topics, ...newTopics];
          contentMaterials = [...contentMaterials, ...newMaterials];
        }
        // Keep each teacher's subject list in sync with the team.
        const users = d.users.map((u) => {
          const before = u.assignments.subjectIds ?? [];
          let after = before;
          for (const [sid, team] of touchedTeams) {
            const realId = sid === "new" ? undefined : sid;
            if (!realId) continue;
            const onTeam = team.includes(u.id);
            const listed = after.includes(realId);
            if (onTeam && !listed) after = [...after, realId];
            if (!onTeam && listed) after = after.filter((x) => x !== realId);
          }
          return after === before ? u : { ...u, assignments: { ...u.assignments, subjectIds: after } };
        });
        return withAudit(
          { ...d, subjects, users, chapters, topics, contentMaterials },
          id ? "update" : "create",
          "Subject",
          `${code} ${name}`,
        );
      }),
    setSubjectFaculty: (subjectId, facultyIds) =>
      setData((d) => {
        const team = [...new Set(facultyIds)];
        const subjects = d.subjects.map((s) =>
          s.id === subjectId ? { ...s, facultyIds: team, facultyId: team[0] ?? "" } : s,
        );
        const users = d.users.map((u) => {
          const before = u.assignments.subjectIds ?? [];
          const onTeam = team.includes(u.id);
          const listed = before.includes(subjectId);
          if (onTeam === listed) return u;
          const after = onTeam ? [...before, subjectId] : before.filter((x) => x !== subjectId);
          return { ...u, assignments: { ...u.assignments, subjectIds: after } };
        });
        const sub = d.subjects.find((s) => s.id === subjectId);
        const names = team.map((fid) => d.users.find((u) => u.id === fid)?.name ?? fid).join(", ");
        return withAudit(
          { ...d, subjects, users },
          "assign",
          "Subject",
          `${sub?.code ?? subjectId} — teaching team: ${names || "none"}`,
        );
      }),
    setSubjectBatchFaculty: (subjectId, batchId, facultyIds) =>
      setData((d) => {
        const ids = [...new Set(facultyIds)];
        const existing = d.subjectBatchTeaching.find((t) => t.subjectId === subjectId && t.batchId === batchId);
        const subjectBatchTeaching =
          ids.length === 0
            ? d.subjectBatchTeaching.filter((t) => t !== existing)
            : existing
              ? d.subjectBatchTeaching.map((t) => (t === existing ? { ...t, facultyIds: ids } : t))
              : [...d.subjectBatchTeaching, { id: uid("sbt"), subjectId, batchId, facultyIds: ids }];
        const sub = d.subjects.find((s) => s.id === subjectId);
        const batch = d.batches.find((b) => b.id === batchId);
        const names = ids.map((fid) => d.users.find((u) => u.id === fid)?.name ?? fid).join(", ");
        return withAudit(
          { ...d, subjectBatchTeaching },
          "assign",
          "Subject",
          `${sub?.code ?? subjectId} × ${batch?.name ?? batchId} — ${names || "no teacher assigned"}`,
        );
      }),
    deleteSubject: (id) =>
      editData((d) => {
        const report = describeDeletion(d, "subject", id);
        if (report.blocked) return d;
        const assessmentIds = new Set(d.opsAssessments.filter((a) => a.subjectId === id).map((a) => a.id));
        return withAudit(
          {
            ...d,
            subjects: d.subjects.filter((s) => s.id !== id),
            chapters: d.chapters.filter((c) => c.subjectId !== id),
            contentMaterials: d.contentMaterials.filter((m) => m.subjectId !== id),
            subjectBatchTeaching: d.subjectBatchTeaching.filter((t) => t.subjectId !== id),
            // Nothing may keep pointing at a subject that no longer exists.
            batches: d.batches.map((b) =>
              b.subjectIds.includes(id) ? { ...b, subjectIds: b.subjectIds.filter((x) => x !== id) } : b,
            ),
            students: d.students.map((s) =>
              s.enrolledSubjectIds.includes(id)
                ? { ...s, enrolledSubjectIds: s.enrolledSubjectIds.filter((x) => x !== id) }
                : s,
            ),
            opsAssessments: d.opsAssessments.filter((a) => a.subjectId !== id),
            assessmentSchedules: d.assessmentSchedules.filter((s) => !assessmentIds.has(s.assessmentId)),
            contentAccess: d.contentAccess.filter((c) => c.subjectId !== id),
            topicReleases: d.topicReleases.filter((t) => t.subjectId !== id),
          },
          "delete",
          "Subject",
          deletionAuditDetail(report),
        );
      }),
    saveBatch: ({ id, name, year, departmentId, programId, studentIds, subjectIds, kind, semesterIds, semesterId }) =>
      setData((d) => {
        const terms = semesterIds?.length ? semesterIds : [semesterId ?? activeSemesterId(d)];
        return withAudit(
          id
            ? {
                ...d,
                batches: d.batches.map((b) =>
                  b.id === id
                    ? { ...b, name, year, departmentId, programId, studentIds: studentIds ?? b.studentIds, subjectIds: subjectIds ?? b.subjectIds, kind: kind ?? b.kind ?? "core", semesterIds: terms }
                    : b,
                ),
              }
            : {
                ...d,
                batches: [
                  ...d.batches,
                  { id: uid("batch"), name, year, departmentId, programId, studentIds: studentIds ?? [], subjectIds: subjectIds ?? [], kind: kind ?? "core", semesterIds: terms },
                ],
              },
          id ? "update" : "create",
          "Batch",
          `${name} · ${terms.map((t) => termLabel(d, t)).join(", ")}`,
        );
      }),
    rolloverBatch: (batchId, semesterId, name) => {
      const newId = uid("batch");
      setData((d) => {
        const source = d.batches.find((b) => b.id === batchId);
        if (!source) return d;
        const copy: Batch = {
          ...source,
          id: newId,
          name: name?.trim() || `${source.name} · ${termLabel(d, semesterId)}`,
          semesterIds: [semesterId],
          studentIds: [...source.studentIds],
          subjectIds: [...source.subjectIds],
        };
        // Teaching teams carry over so the new term does not start with unassigned batches.
        const carriedTeaching = d.subjectBatchTeaching
          .filter((t) => t.batchId === batchId)
          .map((t) => ({ ...t, id: `${t.subjectId}::${newId}`, batchId: newId }));
        return withAudit(
          {
            ...d,
            batches: [...d.batches, copy],
            subjectBatchTeaching: [...d.subjectBatchTeaching, ...carriedTeaching],
          },
          "create",
          "Batch",
          `${copy.name} — rolled over from ${source.name}`,
        );
      });
      return newId;
    },
    deleteBatch: (id) =>
      setData((d) => {
        const report = describeDeletion(d, "batch", id);
        if (report.blocked) return d;
        return withAudit(
          {
            ...d,
            batches: d.batches.filter((b) => b.id !== id),
            subjectBatchTeaching: d.subjectBatchTeaching.filter((t) => t.batchId !== id),
            assessmentSchedules: d.assessmentSchedules.filter((s) => s.batchId !== id),
            contentAccess: d.contentAccess.filter((c) => c.batchId !== id),
            topicReleases: d.topicReleases.filter((t) => t.batchId !== id),
          },
          "delete",
          "Batch",
          deletionAuditDetail(report),
        );
      }),
    saveStudent: ({ id, name, email, rollNo, departmentId, programId, sectionId, enrolledSubjectIds, batchIds }) =>
      setData((d) => {
        const studentId = id ?? uid("stu");
        const next = id
            ? {
                ...d,
                students: d.students.map((s) =>
                  s.id === id
                    ? { ...s, name, email, rollNo: rollNo?.trim() || undefined, departmentId, programId, sectionId: sectionId ?? s.sectionId, enrolledSubjectIds: enrolledSubjectIds ?? s.enrolledSubjectIds }
                    : s,
                ),
              }
            : {
                ...d,
                students: [
                  ...d.students,
                  { id: studentId, name, email, rollNo: rollNo?.trim() || undefined, departmentId, programId, sectionId: sectionId ?? "", enrolledSubjectIds: enrolledSubjectIds ?? [] },
                ],
              };
        const withMemberships = batchIds ? {
          ...next,
          batches: next.batches.map((b) => ({
            ...b,
            studentIds: batchIds.includes(b.id)
              ? [...new Set([...b.studentIds, studentId])]
              : b.studentIds.filter((sid) => sid !== studentId),
          })),
        } : next;
        return withAudit(
          withMemberships,
          id ? "update" : "create",
          "Student",
          name,
        );
      }),
    deleteStudent: (id) =>
      setData((d) =>
        withAudit(
          {
            ...d,
            students: d.students.filter((s) => s.id !== id),
            batches: d.batches.map((b) => ({ ...b, studentIds: b.studentIds.filter((x) => x !== id) })),
            cohorts: d.cohorts.map((c) =>
              c.studentIds.includes(id) ? { ...c, studentIds: c.studentIds.filter((x) => x !== id) } : c,
            ),
          },
          "delete",
          "Student",
          deletionAuditDetail(describeDeletion(d, "student", id)),
        ),
      ),
    assignStudentsToBatch: (batchId, studentIds) =>
      setData((d) => {
        const batch = d.batches.find((b) => b.id === batchId);
        if (!batch) return d;
        return withAudit(
          {
            ...d,
            // Additive: students keep every other batch they already belong to.
            batches: d.batches.map((b) =>
              b.id === batchId
                ? { ...b, studentIds: [...new Set([...b.studentIds, ...studentIds])] }
                : b,
            ),
          },
          "assign",
          "Batch",
          `${studentIds.length} student(s) added to ${batch.name}`,
        );
      }),
    bulkImportStudents: (rows, opts) =>
      new Promise<BulkImportOutcome>((resolve) => {
        const outcome: BulkImportOutcome = {
          created: 0, updated: 0, skipped: 0, departmentsCreated: 0, batchesCreated: 0,
        };
        setData((d) => {
          // Idempotent: the updater may run twice in dev StrictMode, so all
          // counters are assigned from locals rather than incremented in place.
          let created = 0, updated = 0, skipped = 0, depsMade = 0, batchesMade = 0;

          let departments = [...d.departments];
          let batches = [...d.batches];
          let students = [...d.students];
          const ownership = { ...d.ownership };
          const fallbackSchoolId = d.schools[0]?.id ?? "";
          const fallbackDeptId = departments[0]?.id ?? "";
          const year = new Date().getFullYear();

          const subjectByCode = new Map(d.subjects.map((s) => [normalizeKey(s.code), s.id]));
          const deptByKey = new Map(departments.map((x) => [normalizeKey(x.name), x.id]));
          const batchByKey = new Map(batches.map((x) => [normalizeKey(x.name), x.id]));
          const programByKey = new Map<string, string>();
          d.programs.forEach((program) => {
            programByKey.set(normalizeKey(program.name), program.id);
            programByKey.set(normalizeKey(program.code), program.id);
          });
          const studentByRoll = new Map(
            students.filter((s) => s.rollNo).map((s) => [normalizeKey(s.rollNo!), s.id]),
          );
          const studentByEmail = new Map(students.map((s) => [s.email.trim().toLowerCase(), s.id]));
          const batchAdditions = new Map<string, Set<string>>();

          const ensureDepartment = (row: BulkStudentRow): string => {
            if (row.departmentId) return row.departmentId;
            const name = (row.departmentName ?? "").trim();
            if (!name) return fallbackDeptId;
            const key = normalizeKey(name);
            const hit = deptByKey.get(key);
            if (hit) return hit;
            if (!opts.createMissing) return fallbackDeptId;
            const id = uid("dep");
            departments = [...departments, { id, name, schoolId: fallbackSchoolId }];
            deptByKey.set(key, id);
            depsMade += 1;
            return id;
          };

          const ensureBatchByName = (rawName: string, departmentId: string): string | undefined => {
            const name = rawName.trim();
            if (!name) return undefined;
            const key = normalizeKey(name);
            const hit = batchByKey.get(key);
            if (hit) return hit;
            if (!opts.createMissing) return undefined;
            const id = uid("batch");
            batches = [...batches, { id, name, year, departmentId, studentIds: [], subjectIds: [], kind: "core", semesterIds: [activeSemesterId(d)] }];
            batchByKey.set(key, id);
            batchesMade += 1;
            return id;
          };
          /** A row may name several batches; resolved ids are all added to the student. */
          const resolveBatches = (row: BulkStudentRow, departmentId: string): string[] => {
            const ids = [...(row.batchIds ?? [])];
            if (row.batchId) ids.push(row.batchId);
            for (const n of row.batchNames ?? (row.batchName ? [row.batchName] : [])) {
              const id = ensureBatchByName(n, departmentId);
              if (id) ids.push(id);
            }
            return [...new Set(ids.filter(Boolean))];
          };

          for (const row of rows) {
            const email = row.email.trim().toLowerCase();
            const rollKey = normalizeKey(row.rollNo ?? "");
            const departmentId = ensureDepartment(row);
            const batchIds = resolveBatches(row, departmentId);
            const rowBatches = batchIds
              .map((id) => batches.find((b) => b.id === id))
              .filter((b): b is Batch => Boolean(b));
            const programId = row.programId ?? (row.programName ? programByKey.get(normalizeKey(row.programName)) : undefined);

            const codeIds = (row.subjectCodes ?? [])
              .map((c) => subjectByCode.get(normalizeKey(c)))
              .filter((x): x is string => Boolean(x));
            const subjectIds = [...new Set([...rowBatches.flatMap((b) => b.subjectIds), ...codeIds])];

            const existingId = (rollKey ? studentByRoll.get(rollKey) : undefined) ?? studentByEmail.get(email);

            if (existingId) {
              if (!opts.updateExisting) {
                skipped += 1;
              } else {
                students = students.map((s) =>
                  s.id === existingId
                    ? {
                        ...s,
                        name: row.name.trim() || s.name,
                        email: email || s.email,
                        rollNo: row.rollNo?.trim() || s.rollNo,
                        departmentId,
                        programId,
                        enrolledSubjectIds: [...new Set([...s.enrolledSubjectIds, ...subjectIds])],
                      }
                    : s,
                );
                updated += 1;
              }
              for (const bid of batchIds) {
                const set = batchAdditions.get(bid) ?? new Set<string>();
                set.add(existingId);
                batchAdditions.set(bid, set);
              }
              continue;
            }

            const id = uid("stu");
            students = [
              ...students,
              {
                id,
                name: row.name.trim(),
                email,
                rollNo: row.rollNo?.trim() || undefined,
                departmentId,
                programId,
                sectionId: "",
                enrolledSubjectIds: subjectIds,
              },
            ];
            ownership[id] = activeInstitutionId;
            if (rollKey) studentByRoll.set(rollKey, id);
            if (email) studentByEmail.set(email, id);
            created += 1;
            for (const bid of batchIds) {
              const set = batchAdditions.get(bid) ?? new Set<string>();
              set.add(id);
              batchAdditions.set(bid, set);
            }
          }

          if (batchAdditions.size) {
            // Additive: existing memberships in other batches are left alone.
            batches = batches.map((b) => {
              const add = batchAdditions.get(b.id);
              return add ? { ...b, studentIds: [...new Set([...b.studentIds, ...add])] } : b;
            });
          }

          outcome.created = created;
          outcome.updated = updated;
          outcome.skipped = skipped;
          outcome.departmentsCreated = depsMade;
          outcome.batchesCreated = batchesMade;

          const next: StoreData = { ...d, departments, batches, students, ownership };
          return opts.auditLabel
            ? withAudit(next, "create", "Student import", opts.auditLabel)
            : next;
        });
        // Resolve after the state updater has been queued so callers can chunk.
        setTimeout(() => resolve(outcome), 0);
      }),
    removeStudentFromBatch: (batchId, studentId) =>
      setData((d) => ({
        ...d,
        batches: d.batches.map((b) =>
          b.id === batchId ? { ...b, studentIds: b.studentIds.filter((x) => x !== studentId) } : b,
        ),
      })),
    setBatchSubject: (batchId, subjectId, enrolled) =>
      setData((d) => {
        const batch = d.batches.find((b) => b.id === batchId);
        if (!batch) return d;
        const memberIds = new Set(batch.studentIds);
        return {
          ...d,
          batches: d.batches.map((b) =>
            b.id === batchId
              ? {
                  ...b,
                  subjectIds: enrolled
                    ? [...new Set([...b.subjectIds, subjectId])]
                    : b.subjectIds.filter((s) => s !== subjectId),
                }
              : b,
          ),
          students: d.students.map((s) =>
            memberIds.has(s.id)
              ? {
                  ...s,
                  enrolledSubjectIds: enrolled
                    ? [...new Set([...s.enrolledSubjectIds, subjectId])]
                    : s.enrolledSubjectIds.filter((x) => x !== subjectId),
                }
              : s,
          ),
        };
      }),
    saveChapter: ({ id, subjectId, name }) =>
      setData((d) =>
        withAudit(
          id
            ? { ...d, chapters: d.chapters.map((c) => (c.id === id ? { ...c, name } : c)) }
            : {
                ...d,
                chapters: [
                  ...d.chapters,
                  {
                    id: uid("ch"),
                    subjectId,
                    name,
                    order: d.chapters.filter((c) => c.subjectId === subjectId).length + 1,
                  },
                ],
              },
          id ? "update" : "create",
          "Chapter",
          name,
        ),
      ),
    deleteChapter: (id) =>
      setData((d) => {
        const topicIds = new Set(d.topics.filter((t) => t.chapterId === id).map((t) => t.id));
        return withAudit(
          {
            ...d,
            chapters: d.chapters.filter((c) => c.id !== id),
            topics: d.topics.filter((t) => t.chapterId !== id),
            contentMaterials: d.contentMaterials.filter(
              (m) => m.chapterId !== id && !(m.topicId && topicIds.has(m.topicId)),
            ),
          },
          "delete",
          "Chapter",
          deletionAuditDetail(describeDeletion(d, "chapter", id)),
        );
      }),
    moveChapter: (id, dir) =>
      setData((d) => {
        const chapter = d.chapters.find((c) => c.id === id);
        if (!chapter) return d;
        const siblings = d.chapters
          .filter((c) => c.subjectId === chapter.subjectId)
          .sort((a, b) => a.order - b.order);
        const idx = siblings.findIndex((c) => c.id === id);
        const swapWith = siblings[idx + dir];
        if (!swapWith) return d;
        return {
          ...d,
          chapters: d.chapters.map((c) =>
            c.id === chapter.id
              ? { ...c, order: swapWith.order }
              : c.id === swapWith.id
              ? { ...c, order: chapter.order }
              : c,
          ),
        };
      }),
    saveTopic: ({ id, chapterId, name }) =>
      setData((d) =>
        withAudit(
          id
            ? { ...d, topics: d.topics.map((t) => (t.id === id ? { ...t, name } : t)) }
            : { ...d, topics: [...d.topics, { id: uid("top"), chapterId, name }] },
          id ? "update" : "create",
          "Topic",
          name,
        ),
      ),
    deleteTopic: (id) =>
      setData((d) =>
        withAudit(
          {
            ...d,
            topics: d.topics.filter((t) => t.id !== id),
            contentMaterials: d.contentMaterials.filter((m) => m.topicId !== id),
          },
          "delete",
          "Topic",
          deletionAuditDetail(describeDeletion(d, "topic", id)),
        ),
      ),
    saveMaterial: ({ id, subjectId, chapterId, topicId, title, kind, url, transcript, summary, published }) =>
      setData((d) =>
        withAudit(
          id
            ? {
                ...d,
                contentMaterials: d.contentMaterials.map((m) =>
                  m.id === id
                    ? { ...m, title, kind, url, transcript, summary, chapterId, topicId, published: published ?? m.published, updatedAt: new Date().toISOString() }
                    : m,
                ),
              }
            : {
                ...d,
                contentMaterials: [
                  ...d.contentMaterials,
                  {
                    id: uid("cm"),
                    subjectId,
                    chapterId,
                    topicId,
                    title,
                    kind,
                    url,
                    transcript,
                    summary,
                    published: published ?? false,
                    updatedAt: new Date().toISOString(),
                  },
                ],
              },
          id ? "update" : "create",
          "Material",
          title,
        ),
      ),
    deleteMaterial: (id) =>
      setData((d) =>
        withAudit(
          { ...d, contentMaterials: d.contentMaterials.filter((m) => m.id !== id) },
          "delete",
          "Material",
          d.contentMaterials.find((m) => m.id === id)?.title ?? id,
        ),
      ),
  };


  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used within StoreProvider");
  return ctx;
}

// ----- Scope helpers -----
export function visibleDepartmentIds(user: AdminUser, data: StoreData): string[] {
  if (user.role === "dean") return user.assignments.departmentIds ?? [];
  if (user.role === "hod") return user.assignments.departmentIds ?? [];
  const subIds = user.assignments.subjectIds ?? [];
  const deps = new Set(data.subjects.filter((s) => subIds.includes(s.id)).map((s) => s.departmentId));
  return [...deps];
}

export function visibleSubjectIds(user: AdminUser, data: StoreData): string[] {
  if (user.role === "faculty") return user.assignments.subjectIds ?? [];
  const deps = new Set(visibleDepartmentIds(user, data));
  return data.subjects.filter((s) => deps.has(s.departmentId)).map((s) => s.id);
}

export function visibleStudents(user: AdminUser, data: StoreData): Student[] {
  const subIds = new Set(visibleSubjectIds(user, data));
  return data.students.filter((s) => s.enrolledSubjectIds.some((id) => subIds.has(id)));
}

export function visibleSchoolIds(user: AdminUser, data: StoreData): string[] {
  if (user.role === "dean") return user.assignments.schoolIds ?? [];
  const deps = visibleDepartmentIds(user, data);
  return [...new Set(data.departments.filter((d) => deps.includes(d.id)).map((d) => d.schoolId))];
}

// ----- Dean helpers -----
/** Every dean of an institute, tolerating records that only carry the old single field. */
export function schoolDeanIds(school: Pick<School, "deanId" | "deanIds">): string[] {
  const list = school.deanIds ?? (school.deanId ? [school.deanId] : []);
  return [...new Set(list.filter(Boolean) as string[])];
}

/** Deans of an institute, including people whose staff record points at it. */
export function deansOfSchool(data: StoreData, schoolId: string): AdminUser[] {
  const school = data.schools.find((s) => s.id === schoolId);
  const ids = new Set(school ? schoolDeanIds(school) : []);
  for (const u of data.users) {
    if (u.role === "dean" && (u.assignments.schoolIds ?? []).includes(schoolId)) ids.add(u.id);
  }
  return data.users.filter((u) => ids.has(u.id));
}

// ----- Semester helpers -----
/** The term marked active, or the most recent one. */
export function activeSemesterId(data: StoreData): string {
  const current = data.semesters.find((s) => s.isCurrent);
  if (current) return current.id;
  const ordered = [...data.semesters].sort((a, b) => a.startDate.localeCompare(b.startDate));
  return ordered[ordered.length - 1]?.id ?? "";
}

export function termLabel(data: StoreData, semesterId?: string): string {
  return data.semesters.find((s) => s.id === semesterId)?.label ?? "Unassigned term";
}

/** The term a batch belongs to. Legacy batches fall back to the active term. */
export function batchTermIds(data: StoreData, batch: Pick<Batch, "semesterIds" | "semesterId">): string[] {
  return batch.semesterIds?.length ? batch.semesterIds : [batch.semesterId ?? activeSemesterId(data)].filter(Boolean);
}

/** Primary display term: current when included, otherwise the newest assigned term. */
export function batchTermId(data: StoreData, batch: Pick<Batch, "semesterIds" | "semesterId">): string {
  const ids = batchTermIds(data, batch);
  const active = activeSemesterId(data);
  return ids.includes(active) ? active : orderedTerms(data).find((t) => ids.includes(t.id))?.id ?? active;
}

export function batchIsInTerm(data: StoreData, batch: Pick<Batch, "semesterIds" | "semesterId">, semesterId: string): boolean {
  return batchTermIds(data, batch).includes(semesterId);
}

export function batchesInTerm(data: StoreData, semesterId: string): Batch[] {
  return data.batches.filter((b) => batchIsInTerm(data, b, semesterId));
}

/** Terms ordered newest first. */
export function orderedTerms(data: StoreData): Semester[] {
  return [...data.semesters].sort((a, b) => b.startDate.localeCompare(a.startDate));
}

export function nextSemesterId(data: StoreData, semesterId: string): string | null {
  const ordered = [...data.semesters].sort((a, b) => a.startDate.localeCompare(b.startDate));
  const idx = ordered.findIndex((s) => s.id === semesterId);
  if (idx < 0 || idx === ordered.length - 1) return null;
  return ordered[idx + 1].id;
}

// ----- Per-campus terms -----
/** Every term schedule a campus has set up, newest first. */
export function campusTermsFor(data: StoreData, campusId: string | null | undefined): CampusTerm[] {
  if (!campusId) return [];
  return (data.campusTerms ?? [])
    .filter((t) => t.campusId === campusId)
    .sort((a, b) => b.startDate.localeCompare(a.startDate));
}

/** One campus's schedule for a term, or undefined when it is not set up there. */
export function campusTerm(
  data: StoreData,
  campusId: string | null | undefined,
  semesterId: string,
): CampusTerm | undefined {
  if (!campusId) return undefined;
  return (data.campusTerms ?? []).find((t) => t.campusId === campusId && t.semesterId === semesterId);
}

/** Terms this campus has dates for — the only ones it can be switched to. */
export function termsSetUpFor(data: StoreData, campusId: string | null | undefined): Semester[] {
  const ids = new Set(campusTermsFor(data, campusId).map((t) => t.semesterId));
  return orderedTerms(data).filter((s) => ids.has(s.id));
}

/**
 * The term active on a campus. Returns "" when the campus has no active term
 * yet — the caller shows a "set this up" prompt rather than guessing.
 */
export function currentTermIdFor(data: StoreData, campusId: string | null | undefined): string {
  if (!campusId) return activeSemesterId(data);
  return campusTermsFor(data, campusId).find((t) => t.isCurrent)?.semesterId ?? "";
}

/** Read-only once the campus has moved on to a different term. */
export function isTermArchivedForCampus(
  data: StoreData,
  campusId: string | null | undefined,
  semesterId: string,
): boolean {
  if (!campusId) return isArchivedTerm(data, semesterId);
  const active = currentTermIdFor(data, campusId);
  if (!active) return false;
  return active !== semesterId;
}

/** Campuses of the active partner still without an active term. */
export function campusesMissingActiveTerm(data: StoreData): Campus[] {
  return data.campuses.filter((c) => !currentTermIdFor(data, c.id));
}

/** A term that has already ended is read-only everywhere in the platform. */
export function isArchivedTerm(data: StoreData, semesterId: string): boolean {
  const sem = data.semesters.find((s) => s.id === semesterId);
  if (!sem) return false;
  return !sem.isCurrent;
}

export function previousSemesterId(data: StoreData, semesterId: string): string | null {
  const ordered = [...data.semesters].sort((a, b) => a.startDate.localeCompare(b.startDate));
  const idx = ordered.findIndex((s) => s.id === semesterId);
  if (idx <= 0) return null;
  return ordered[idx - 1].id;
}

export function attemptsInSemester(user: AdminUser, data: StoreData, semesterId: string) {
  const subIds = new Set(visibleSubjectIds(user, data));
  const assIds = new Set(
    data.assessments.filter((a) => a.semesterId === semesterId && subIds.has(a.subjectId)).map((a) => a.id),
  );
  return data.attempts.filter((a) => a.semesterId === semesterId && assIds.has(a.assessmentId));
}

export function progressInSemester(user: AdminUser, data: StoreData, semesterId: string) {
  const subIds = new Set(visibleSubjectIds(user, data));
  return data.learningProgress.filter((p) => p.semesterId === semesterId && subIds.has(p.subjectId));
}

// ----- Topic-score derivation -----
function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 0xffffffff;
}

export interface TopicScore {
  topicId: string;
  chapterId: string;
  subjectId: string;
  studentId: string;
  score: number;
}

export function topicScoresFor(
  user: AdminUser,
  data: StoreData,
  semesterId: string,
): TopicScore[] {
  const subIds = visibleSubjectIds(user, data);
  const subSet = new Set(subIds);
  const semAttempts = data.attempts.filter(
    (a) => a.semesterId === semesterId && a.score != null,
  );
  const assessmentSubject = new Map(data.assessments.map((a) => [a.id, a.subjectId]));

  const sumBy = new Map<string, { total: number; n: number }>();
  for (const att of semAttempts) {
    const subId = assessmentSubject.get(att.assessmentId);
    if (!subId || !subSet.has(subId)) continue;
    const key = `${att.studentId}::${subId}`;
    const cur = sumBy.get(key) ?? { total: 0, n: 0 };
    cur.total += att.score ?? 0;
    cur.n += 1;
    sumBy.set(key, cur);
  }

  const topicsBySubject = new Map<string, Topic[]>();
  for (const ch of data.chapters) {
    if (!subSet.has(ch.subjectId)) continue;
    const ts = data.topics.filter((t) => t.chapterId === ch.id);
    const arr = topicsBySubject.get(ch.subjectId) ?? [];
    arr.push(...ts);
    topicsBySubject.set(ch.subjectId, arr);
  }
  const chapterOf = new Map(data.topics.map((t) => [t.id, t.chapterId]));

  const out: TopicScore[] = [];
  const enrolledStudents = data.students.filter((s) =>
    s.enrolledSubjectIds.some((id) => subSet.has(id)),
  );
  for (const stu of enrolledStudents) {
    for (const subId of stu.enrolledSubjectIds) {
      if (!subSet.has(subId)) continue;
      const avg = sumBy.get(`${stu.id}::${subId}`);
      if (!avg || avg.n === 0) continue;
      const base = avg.total / avg.n;
      const ts = topicsBySubject.get(subId) ?? [];
      for (const t of ts) {
        const offset = (hashStr(stu.id + t.id) - 0.5) * 30;
        const score = Math.max(0, Math.min(100, Math.round(base + offset)));
        out.push({
          topicId: t.id,
          chapterId: chapterOf.get(t.id)!,
          subjectId: subId,
          studentId: stu.id,
          score,
        });
      }
    }
  }
  return out;
}

/** Muted style for tags of a deactivated campus or institute. */
export const INACTIVE_TAG = "opacity-50 line-through decoration-muted-foreground";
export const isActive = (x?: { active?: boolean } | null) => x?.active !== false;
