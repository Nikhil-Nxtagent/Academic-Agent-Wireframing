import type { Basics, Education, Goals } from "../../schemas";
import { INDUSTRY_OPTIONS } from "../../schemas";

export type SegmentKey = "basics" | "education" | "projects" | "links" | "goals";

export type QuestionKind =
  | { type: "text"; placeholder?: string; long?: boolean; inputType?: "text" | "email" | "tel" }
  | { type: "choice"; options: { value: string; label: string }[] }
  | { type: "multi"; options: { value: string; label: string }[]; allowCustom?: boolean }
  | { type: "tags"; placeholder?: string }
  | { type: "photo" }
  | { type: "project" }
  | { type: "cert" };

export type Question = {
  id: string;
  segment: SegmentKey;
  prompt: string;
  kind: QuestionKind;
  optional?: boolean;
  // path identifies which slice + field to write to
  target:
    | { slice: "basics"; field: keyof Basics }
    | { slice: "education"; field: keyof Education }
    | { slice: "goals"; field: keyof Goals }
    | { slice: "education"; field: "projects"; mode: "append" }
    | { slice: "education"; field: "certifications"; mode: "append" };
};

const yearOptions = [
  { value: "1", label: "Year 1" },
  { value: "2", label: "Year 2" },
  { value: "3", label: "Year 3" },
  { value: "4", label: "Year 4" },
  { value: "5", label: "Year 5+" },
];

export const SEGMENTS: { key: SegmentKey; label: string }[] = [
  { key: "basics", label: "Basics" },
  { key: "education", label: "Education" },
  { key: "projects", label: "Projects & Certs" },
  { key: "links", label: "Links" },
  { key: "goals", label: "Goals" },
];

export const SEGMENT_INTRO: Record<SegmentKey, string> = {
  basics: "Let's start with the basics — who you are.",
  education: "Now your academic journey.",
  projects: "Time to show your work.",
  links: "Where can recruiters find you online?",
  goals: "And finally, where you're headed.",
};

export const SCRIPT: Question[] = [
  // BASICS
  { id: "fullName", segment: "basics", prompt: "What's your full name?", kind: { type: "text", placeholder: "e.g. Manasa Penumetcha", inputType: "text" }, target: { slice: "basics", field: "fullName" } },
  { id: "preferredName", segment: "basics", prompt: "What should we call you for short?", optional: true, kind: { type: "text", placeholder: "Preferred name" }, target: { slice: "basics", field: "preferredName" } },
  { id: "email", segment: "basics", prompt: "What's the best email to reach you on?", kind: { type: "text", placeholder: "you@univ.edu", inputType: "email" }, target: { slice: "basics", field: "email" } },
  { id: "phone", segment: "basics", prompt: "And a phone number? (optional)", optional: true, kind: { type: "text", placeholder: "+91…", inputType: "tel" }, target: { slice: "basics", field: "phone" } },
  { id: "university", segment: "basics", prompt: "Which university are you at?", kind: { type: "text", placeholder: "University name" }, target: { slice: "basics", field: "university" } },
  { id: "program", segment: "basics", prompt: "What's your program or major?", kind: { type: "text", placeholder: "e.g. BTech CSE" }, target: { slice: "basics", field: "program" } },
  { id: "year", segment: "basics", prompt: "Which year are you in right now?", kind: { type: "choice", options: yearOptions }, target: { slice: "basics", field: "year" } },
  { id: "graduation", segment: "basics", prompt: "When do you expect to graduate?", optional: true, kind: { type: "text", placeholder: "e.g. 2027" }, target: { slice: "basics", field: "graduation" } },
  { id: "city", segment: "basics", prompt: "Which city are you based in?", optional: true, kind: { type: "text", placeholder: "City" }, target: { slice: "basics", field: "city" } },
  { id: "country", segment: "basics", prompt: "And the country?", optional: true, kind: { type: "text", placeholder: "Country" }, target: { slice: "basics", field: "country" } },
  { id: "photoUrl", segment: "basics", prompt: "Want to add a profile photo? (JPG or PNG, up to 2 MB)", optional: true, kind: { type: "photo" }, target: { slice: "basics", field: "photoUrl" } },

  // EDUCATION
  { id: "tenth", segment: "education", prompt: "What was your 10th grade percentage?", optional: true, kind: { type: "text", placeholder: "e.g. 92" }, target: { slice: "education", field: "tenth" } },
  { id: "twelfth", segment: "education", prompt: "And your 12th grade percentage?", optional: true, kind: { type: "text", placeholder: "e.g. 89" }, target: { slice: "education", field: "twelfth" } },
  { id: "cgpa", segment: "education", prompt: "What's your current CGPA?", kind: { type: "text", placeholder: "e.g. 8.6" }, target: { slice: "education", field: "cgpa" } },
  { id: "cgpaScale", segment: "education", prompt: "On what scale?", kind: { type: "choice", options: [{ value: "10", label: "/10" }, { value: "4", label: "/4" }] }, target: { slice: "education", field: "cgpaScale" } },
  { id: "courses", segment: "education", prompt: "List a few key courses you've taken.", optional: true, kind: { type: "tags", placeholder: "Add a course" }, target: { slice: "education", field: "courses" } },

  // PROJECTS & CERTS
  { id: "projects", segment: "projects", prompt: "Tell me about a project you've built.", optional: true, kind: { type: "project" }, target: { slice: "education", field: "projects", mode: "append" } },
  { id: "certifications", segment: "projects", prompt: "Any certifications worth mentioning?", optional: true, kind: { type: "cert" }, target: { slice: "education", field: "certifications", mode: "append" } },

  // LINKS
  { id: "linkedin", segment: "links", prompt: "Drop your LinkedIn URL.", kind: { type: "text", placeholder: "https://linkedin.com/in/…" }, target: { slice: "education", field: "linkedin" } },
  { id: "github", segment: "links", prompt: "GitHub profile?", optional: true, kind: { type: "text", placeholder: "https://github.com/…" }, target: { slice: "education", field: "github" } },
  { id: "portfolio", segment: "links", prompt: "Portfolio or personal site?", optional: true, kind: { type: "text", placeholder: "https://your-site.com" }, target: { slice: "education", field: "portfolio" } },

  // GOALS
  { id: "targetRole", segment: "goals", prompt: "What's your target role?", kind: { type: "text", placeholder: "e.g. Software Engineer, Product Manager" }, target: { slice: "goals", field: "targetRole" } },
  { id: "industries", segment: "goals", prompt: "Which industries excite you?", optional: true, kind: { type: "multi", options: INDUSTRY_OPTIONS.map((i) => ({ value: i, label: i })) }, target: { slice: "goals", field: "industries" } },
  { id: "higherStudies", segment: "goals", prompt: "Thinking about higher studies?", kind: { type: "choice", options: [
      { value: "None", label: "Not now" },
      { value: "Masters", label: "Masters" },
      { value: "PhD", label: "PhD" },
      { value: "MBA", label: "MBA" },
    ] }, target: { slice: "goals", field: "higherStudies" } },
  { id: "studiesCountry", segment: "goals", prompt: "Any preferred country for higher studies?", optional: true, kind: { type: "text", placeholder: "Country" }, target: { slice: "goals", field: "studiesCountry" } },
  { id: "dreamCompanies", segment: "goals", prompt: "List a few dream companies.", optional: true, kind: { type: "tags", placeholder: "Add a company" }, target: { slice: "goals", field: "dreamCompanies" } },
  { id: "salaryRange", segment: "goals", prompt: "Any target salary range? (optional)", optional: true, kind: { type: "text", placeholder: "e.g. 12-18 LPA" }, target: { slice: "goals", field: "salaryRange" } },
  { id: "oneYearGoal", segment: "goals", prompt: "Where do you want to be one year from now?", kind: { type: "text", long: true, placeholder: "Your one-year goal…" }, target: { slice: "goals", field: "oneYearGoal" } },
  { id: "fiveYearGoal", segment: "goals", prompt: "And five years from now?", optional: true, kind: { type: "text", long: true, placeholder: "Your five-year vision…" }, target: { slice: "goals", field: "fiveYearGoal" } },
  { id: "skillsToBuild", segment: "goals", prompt: "Which skills do you want to build?", optional: true, kind: { type: "tags", placeholder: "Add a skill" }, target: { slice: "goals", field: "skillsToBuild" } },
];
