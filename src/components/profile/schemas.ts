import { z } from "zod";

export const basicsSchema = z.object({
  fullName: z.string().trim().max(100).default(""),
  preferredName: z.string().trim().max(60).default(""),
  email: z.string().trim().max(255).email().or(z.literal("")).default(""),
  phone: z.string().trim().max(30).default(""),
  dob: z.string().trim().max(20).default(""),
  gender: z.string().trim().max(30).default(""),
  university: z.string().trim().max(120).default(""),
  program: z.string().trim().max(120).default(""),
  year: z.string().trim().max(20).default(""),
  graduation: z.string().trim().max(20).default(""),
  city: z.string().trim().max(80).default(""),
  country: z.string().trim().max(80).default(""),
  photoUrl: z.string().trim().max(2000).default(""),
});

export const certSchema = z.object({
  name: z.string().trim().max(120).default(""),
  issuer: z.string().trim().max(120).default(""),
  year: z.string().trim().max(10).default(""),
});

export const projectSchema = z.object({
  title: z.string().trim().max(120).default(""),
  description: z.string().trim().max(240).default(""),
  link: z.string().trim().max(2000).default(""),
});

export const educationSchema = z.object({
  tenth: z.string().trim().max(10).default(""),
  twelfth: z.string().trim().max(10).default(""),
  cgpa: z.string().trim().max(10).default(""),
  cgpaScale: z.enum(["10", "4"]).default("10"),
  courses: z.array(z.string().trim().max(80)).default([]),
  certifications: z.array(certSchema).default([]),
  projects: z.array(projectSchema).default([]),
  linkedin: z.string().trim().max(2000).default(""),
  github: z.string().trim().max(2000).default(""),
  portfolio: z.string().trim().max(2000).default(""),
});

export const goalsSchema = z.object({
  targetRole: z.string().trim().max(120).default(""),
  industries: z.array(z.string()).default([]),
  higherStudies: z.enum(["None", "Masters", "PhD", "MBA"]).default("None"),
  studiesCountry: z.string().trim().max(80).default(""),
  dreamCompanies: z.array(z.string().trim().max(80)).default([]),
  salaryRange: z.string().trim().max(60).default(""),
  oneYearGoal: z.string().trim().max(500).default(""),
  fiveYearGoal: z.string().trim().max(500).default(""),
  skillsToBuild: z.array(z.string().trim().max(60)).default([]),
});

export type Basics = z.infer<typeof basicsSchema>;
export type Education = z.infer<typeof educationSchema>;
export type Goals = z.infer<typeof goalsSchema>;
export type Certification = z.infer<typeof certSchema>;
export type Project = z.infer<typeof projectSchema>;

export const emptyBasics: Basics = basicsSchema.parse({});
export const emptyEducation: Education = educationSchema.parse({});
export const emptyGoals: Goals = goalsSchema.parse({});

export const demoBasics: Basics = basicsSchema.parse({
  fullName: "Vatsav Pothuri",
  preferredName: "Vatsav",
  email: "vatsav.pothuri@srmap.edu.in",
  phone: "+91 98765 43210",
  dob: "2005-03-14",
  gender: "Male",
  university: "SRM University AP",
  program: "BTech Computer Science",
  year: "3",
  graduation: "2027",
  city: "Amaravati",
  country: "India",
  photoUrl: "",
});

export const demoEducation: Education = educationSchema.parse({
  tenth: "94",
  twelfth: "91",
  cgpa: "8.7",
  cgpaScale: "10",
  courses: [
    "Data Structures & Algorithms",
    "Database Management Systems",
    "Operating Systems",
    "Machine Learning",
    "Web Development",
  ],
  certifications: [
    { name: "AWS Certified Cloud Practitioner", issuer: "Amazon Web Services", year: "2025" },
    { name: "Google Data Analytics", issuer: "Google", year: "2024" },
  ],
  projects: [
    {
      title: "StudyPal — AI study planner",
      description: "React + FastAPI app that turns syllabi into weekly study plans with spaced-repetition reminders.",
      link: "https://github.com/vatsav/studypal",
    },
    {
      title: "CampusHive",
      description: "Realtime student community platform with events, clubs, and threaded discussions. 400+ active users.",
      link: "https://campushive.app",
    },
  ],
  linkedin: "https://linkedin.com/in/vatsav-pothuri",
  github: "https://github.com/vatsav",
  portfolio: "https://vatsav.io",
});

export const demoGoals: Goals = goalsSchema.parse({
  targetRole: "Software Engineer",
  industries: ["Tech", "Product"],
  higherStudies: "Masters",
  studiesCountry: "USA",
  dreamCompanies: ["Google", "Stripe", "Vercel", "Linear"],
  salaryRange: "18-25 LPA",
  oneYearGoal:
    "Land a strong SDE internship, ship two production-grade side projects, and get comfortable with system design fundamentals.",
  fiveYearGoal:
    "Work as a senior engineer at a top product company, contribute to open source, and mentor students breaking into tech.",
  skillsToBuild: ["System Design", "TypeScript", "Distributed Systems", "Product Sense"],
});


export const INDUSTRY_OPTIONS = [
  "Tech",
  "Finance",
  "Consulting",
  "Research",
  "Product",
  "Design",
  "Other",
] as const;

// Counts how many of the listed values are non-empty.
export function countFilled(values: unknown[]): number {
  return values.filter((v) => {
    if (Array.isArray(v)) return v.length > 0;
    if (typeof v === "string") return v.trim().length > 0;
    return v != null;
  }).length;
}

export function basicsCompletion(b: Basics) {
  const required = [b.fullName, b.email, b.university, b.program];
  const optional = [
    b.preferredName,
    b.phone,
    b.year,
    b.graduation,
    b.city,
    b.country,
    b.photoUrl,
  ];
  const score = countFilled(required) + 0.5 * countFilled(optional);
  const max = required.length + 0.5 * optional.length;
  return { filled: countFilled([...required, ...optional]), total: required.length + optional.length, pct: Math.min(100, Math.round((score / max) * 100)) };
}

export function educationCompletion(e: Education) {
  const required = [e.cgpa, e.linkedin];
  const optional = [
    e.tenth,
    e.twelfth,
    e.courses,
    e.certifications,
    e.projects,
    e.github,
    e.portfolio,
  ];
  const score = countFilled(required) + 0.5 * countFilled(optional);
  const max = required.length + 0.5 * optional.length;
  return { filled: countFilled([...required, ...optional]), total: required.length + optional.length, pct: Math.min(100, Math.round((score / max) * 100)) };
}

export function projectsCompletion(e: Education) {
  const items = [e.projects, e.certifications];
  const filled = countFilled(items);
  // 1 project = 60%, 1 cert = 40%, both = 100%
  const pct = Math.min(
    100,
    (e.projects.length > 0 ? 60 : 0) + (e.certifications.length > 0 ? 40 : 0),
  );
  return { filled, total: 2, pct };
}

export function linksCompletion(e: Education) {
  const items = [e.linkedin, e.github, e.portfolio];
  const filled = countFilled(items);
  // linkedin = 50%, github = 30%, portfolio = 20%
  const pct = Math.min(
    100,
    (e.linkedin ? 50 : 0) + (e.github ? 30 : 0) + (e.portfolio ? 20 : 0),
  );
  return { filled, total: items.length, pct };
}

export function goalsCompletion(g: Goals) {
  const required = [g.targetRole, g.oneYearGoal];
  const optional = [
    g.industries,
    g.higherStudies !== "None" ? g.higherStudies : "",
    g.studiesCountry,
    g.dreamCompanies,
    g.salaryRange,
    g.fiveYearGoal,
    g.skillsToBuild,
  ];
  const score = countFilled(required) + 0.5 * countFilled(optional);
  const max = required.length + 0.5 * optional.length;
  return { filled: countFilled([...required, ...optional]), total: required.length + optional.length, pct: Math.min(100, Math.round((score / max) * 100)) };
}
