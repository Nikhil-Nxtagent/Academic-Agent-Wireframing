export const academicStudent = {
  name: "Aarav Sharma",
  rollNo: "CSE21B045",
  program: "B.Tech — Computer Science & Engineering",
  department: "Computer Science & Engineering",
  branch: "CSE",
  batch: "2021–2025",
  section: "B",
  mentor: "Dr. Priya Menon",
};

export type AcademicSubject = {
  id: string;
  name: string;
  code: string;
  credits: number;
  scorePct: number;
  completionPct: number;
};

export type AcademicMetric = {
  id: string;
  label: string;
  score: number;
  band: "Low" | "Mid" | "High";
};

export type AcademicAssessmentStatus = "ongoing" | "upcoming";

export type AcademicAssessment = {
  id: string;
  subjectId: string;
  subject: string;
  round: 1 | 2;
  description: string;
  durationLabel: string;
  deadline: string;
  opensOn?: string;
  status: AcademicAssessmentStatus;
};

export type AcademicTerm = {
  id: string;
  label: string;
  year: string;
  yearLabelShort: string;
  isCurrent?: boolean;
  subjects: AcademicSubject[];
  assessments: AcademicAssessment[];
  practiceComm: AcademicMetric[];
};

const band = (s: number): AcademicMetric["band"] =>
  s >= 75 ? "High" : s >= 55 ? "Mid" : "Low";

const comm = (
  attendance: number,
  participation: number,
  assignments: number,
  labs: number,
): AcademicMetric[] => [
  { id: "attendance", label: "Class attendance", score: attendance, band: band(attendance) },
  { id: "participation", label: "Class participation", score: participation, band: band(participation) },
  { id: "assignments", label: "Assignment submission", score: assignments, band: band(assignments) },
  { id: "labs", label: "Lab performance", score: labs, band: band(labs) },
];

export const academicTerms: AcademicTerm[] = [
  {
    id: "sem-1",
    label: "Semester 1",
    year: "2021–2022",
    yearLabelShort: "1st Year",
    subjects: [
      { id: "math1", name: "Engineering Mathematics I", code: "MA1101", credits: 4, scorePct: 72, completionPct: 100 },
      { id: "phy", name: "Engineering Physics", code: "PH1101", credits: 4, scorePct: 68, completionPct: 100 },
      { id: "cprog", name: "Programming in C", code: "CS1101", credits: 4, scorePct: 81, completionPct: 100 },
      { id: "eng", name: "Communication Skills", code: "HS1101", credits: 2, scorePct: 76, completionPct: 100 },
      { id: "egd", name: "Engineering Graphics", code: "ME1101", credits: 3, scorePct: 64, completionPct: 100 },
    ],
    assessments: [],
    practiceComm: comm(82, 58, 70, 66),
  },
  {
    id: "sem-2",
    label: "Semester 2",
    year: "2021–2022",
    yearLabelShort: "1st Year",
    subjects: [
      { id: "math2", name: "Engineering Mathematics II", code: "MA1201", credits: 4, scorePct: 70, completionPct: 100 },
      { id: "chem", name: "Engineering Chemistry", code: "CH1201", credits: 4, scorePct: 65, completionPct: 100 },
      { id: "ds", name: "Data Structures", code: "CS1201", credits: 4, scorePct: 79, completionPct: 100 },
      { id: "ee", name: "Basic Electrical Engineering", code: "EE1201", credits: 3, scorePct: 62, completionPct: 100 },
      { id: "env", name: "Environmental Science", code: "BT1201", credits: 2, scorePct: 74, completionPct: 100 },
    ],
    assessments: [],
    practiceComm: comm(84, 60, 72, 68),
  },
  {
    id: "sem-3",
    label: "Semester 3",
    year: "2022–2023",
    yearLabelShort: "2nd Year",
    subjects: [
      { id: "math3", name: "Discrete Mathematics", code: "MA2101", credits: 4, scorePct: 75, completionPct: 100 },
      { id: "daa", name: "Design & Analysis of Algorithms", code: "CS2101", credits: 4, scorePct: 71, completionPct: 100 },
      { id: "dld", name: "Digital Logic Design", code: "EC2101", credits: 3, scorePct: 68, completionPct: 100 },
      { id: "oop", name: "Object Oriented Programming", code: "CS2102", credits: 4, scorePct: 83, completionPct: 100 },
      { id: "coa", name: "Computer Organization", code: "CS2103", credits: 3, scorePct: 60, completionPct: 100 },
    ],
    assessments: [],
    practiceComm: comm(80, 64, 75, 70),
  },
  {
    id: "sem-4",
    label: "Semester 4",
    year: "2022–2023",
    yearLabelShort: "2nd Year",
    subjects: [
      { id: "ma4", name: "Probability & Statistics", code: "MA2201", credits: 4, scorePct: 67, completionPct: 100 },
      { id: "mp", name: "Microprocessors", code: "EC2201", credits: 3, scorePct: 58, completionPct: 100 },
      { id: "algo", name: "Advanced Algorithms", code: "CS2201", credits: 4, scorePct: 74, completionPct: 100 },
      { id: "web", name: "Web Technologies", code: "CS2202", credits: 3, scorePct: 88, completionPct: 100 },
      { id: "pyl", name: "Python for Engineers", code: "CS2203", credits: 3, scorePct: 85, completionPct: 100 },
    ],
    assessments: [],
    practiceComm: comm(78, 70, 78, 72),
  },
  {
    id: "sem-5",
    label: "Semester 5",
    year: "2023–2024",
    yearLabelShort: "3rd Year",
    subjects: [
      { id: "dbms5", name: "Database Concepts", code: "CS3101", credits: 4, scorePct: 76, completionPct: 100 },
      { id: "os5", name: "Operating Systems Foundations", code: "CS3102", credits: 4, scorePct: 62, completionPct: 100 },
      { id: "se5", name: "Software Engineering Basics", code: "CS3103", credits: 3, scorePct: 70, completionPct: 100 },
      { id: "ml5", name: "Intro to Machine Learning", code: "CS3104", credits: 3, scorePct: 80, completionPct: 100 },
      { id: "cn5", name: "Networking Fundamentals", code: "CS3105", credits: 3, scorePct: 55, completionPct: 100 },
    ],
    assessments: [],
    practiceComm: comm(81, 66, 74, 68),
  },
  {
    id: "sem-6",
    label: "Semester 6",
    year: "2024–2025",
    yearLabelShort: "3rd Year",
    isCurrent: true,
    subjects: [
      { id: "dbms", name: "Database Management Systems", code: "CS3401", credits: 4, scorePct: 78, completionPct: 82 },
      { id: "os", name: "Operating Systems", code: "CS3402", credits: 4, scorePct: 64, completionPct: 71 },
      { id: "cn", name: "Computer Networks", code: "CS3403", credits: 3, scorePct: 42, completionPct: 58 },
      { id: "se", name: "Software Engineering", code: "CS3404", credits: 3, scorePct: 71, completionPct: 35 },
      { id: "toc", name: "Theory of Computation", code: "CS3405", credits: 4, scorePct: 38, completionPct: 28 },
      { id: "ai", name: "Artificial Intelligence", code: "CS3406", credits: 3, scorePct: 55, completionPct: 66 },
    ],
    assessments: [
      {
        id: "ac-dbms-r1",
        subjectId: "dbms",
        subject: "Database Management Systems",
        round: 1,
        description:
          "Covers relational model, normalization, SQL queries, and transaction basics from units 1–3.",
        durationLabel: "20 Minutes",
        deadline: "May 24, 2026, 11:59 PM",
        status: "ongoing",
      },
      {
        id: "ac-os-r1",
        subjectId: "os",
        subject: "Operating Systems",
        round: 1,
        description:
          "Process scheduling, synchronization primitives, and deadlock handling concepts.",
        durationLabel: "25 Minutes",
        deadline: "May 26, 2026, 11:59 PM",
        status: "ongoing",
      },
      {
        id: "ac-ai-r1",
        subjectId: "ai",
        subject: "Artificial Intelligence",
        round: 1,
        description:
          "Search strategies, heuristics, and basic knowledge representation.",
        durationLabel: "20 Minutes",
        deadline: "May 28, 2026, 11:59 PM",
        status: "ongoing",
      },
      {
        id: "ac-cn-r1",
        subjectId: "cn",
        subject: "Computer Networks",
        round: 1,
        description:
          "OSI/TCP-IP layering, addressing, and transport-layer reliability.",
        durationLabel: "20 Minutes",
        deadline: "Jun 02, 2026, 11:59 PM",
        opensOn: "May 30, 2026, 09:00 AM",
        status: "upcoming",
      },
      {
        id: "ac-se-r1",
        subjectId: "se",
        subject: "Software Engineering",
        round: 1,
        description:
          "SDLC models, requirements engineering, and basic design principles.",
        durationLabel: "20 Minutes",
        deadline: "Jun 05, 2026, 11:59 PM",
        opensOn: "Jun 01, 2026, 09:00 AM",
        status: "upcoming",
      },
      {
        id: "ac-toc-r1",
        subjectId: "toc",
        subject: "Theory of Computation",
        round: 1,
        description:
          "Finite automata, regular languages, and context-free grammars.",
        durationLabel: "25 Minutes",
        deadline: "Jun 09, 2026, 11:59 PM",
        opensOn: "Jun 04, 2026, 09:00 AM",
        status: "upcoming",
      },
    ],
    practiceComm: comm(86, 62, 74, 54),
  },
];

export const currentAcademicTerm =
  academicTerms.find((t) => t.isCurrent) ?? academicTerms[academicTerms.length - 1];

// Back-compat exports — default to current term
export const academicSubjects = currentAcademicTerm.subjects;
export const academicAssessments = currentAcademicTerm.assessments;
export const academicPracticeComm = currentAcademicTerm.practiceComm;
