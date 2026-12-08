/**
 * Static knowledge base for the Operations Admin "Setup" hub.
 * Pure data — no store access — so it can be searched cheaply and reused anywhere.
 */

export type KnowledgeLink = { label: string; to: string };

export type ModuleGuide = {
  id: string;
  title: string;
  group: string;
  to: string;
  summary: string;
  capabilities: string[];
  dependsOn: string[];
  feeds: string[];
  keywords: string[];
  /** Key into the store's data object used to show a live count, when meaningful. */
  countKey?: string;
  countLabel?: string;
};

export type ConceptArticle = {
  id: string;
  title: string;
  summary: string;
  body: string[];
  keywords: string[];
  links?: KnowledgeLink[];
};

export type FaqEntry = {
  id: string;
  question: string;
  answer: string[];
  keywords: string[];
  links?: KnowledgeLink[];
};

export const moduleGuides: ModuleGuide[] = [
  {
    id: "campuses",
    title: "Campuses",
    group: "Partner",
    to: "/ops/campuses",
    summary:
      "A partner university can run several campuses. Every institute belongs to one campus, and a campus code always extends the partner code (KLU → KLU-MAIN).",
    capabilities: [
      "Create, rename and delete campuses",
      "Give each campus a code that extends the partner code",
      "Filter the whole portal to one campus from the switcher at the top",
    ],
    dependsOn: ["Partner"],
    feeds: ["Institutes", "Structure tree", "Reports", "Bulk import templates"],
    keywords: ["campus", "campuses", "location", "city", "campus code", "branch"],
    countKey: "campuses",
    countLabel: "campuses",
  },
  {
    id: "institutes",
    title: "Institutes",
    group: "Partner",
    to: "/ops/institutes",
    summary:
      "Colleges or schools inside the institution. Each institute can have multiple deans and owns a set of departments.",
    capabilities: ["Create, rename and delete institutes", "Assign multiple deans", "See the departments and staff inside"],
    dependsOn: ["Partner", "Faculty (for the dean)"],
    feeds: ["Departments", "Dean portal scope", "Structure tree", "Reports"],
    keywords: ["institute", "school", "college", "dean", "structure"],
    countKey: "schools",
    countLabel: "institutes",
  },
  {
    id: "programs",
    title: "Programs",
    group: "Partner",
    to: "/ops/programs",
    summary: "Degree programmes linked directly to an institute and one of its departments.",
    capabilities: ["Create and edit programs", "Choose the institute and its department", "Review directly assigned batches and students"],
    dependsOn: ["Institutes", "Departments"],
    feeds: ["Batches", "Student program view", "Reports"],
    keywords: ["program", "programme", "degree", "btech", "course", "curriculum"],
    countKey: "programs",
    countLabel: "programs",
  },
  {
    id: "calendar",
    title: "Calendar",
    group: "Partner",
    to: "/ops/calendar",
    summary: "Shared academic terms with campus schedules and optional institute-specific overrides.",
    capabilities: [
      "Add terms once for the whole university",
      "Give every campus its own start and end dates for a term",
      "Mark the running term separately on each campus",
      "Override dates or the active term for an institute when it differs from its campus",
      "Drive term filters everywhere",
    ],
    dependsOn: ["Partner"],
    feeds: ["Term selector in the header", "Reports", "Scheduled content release"],
    keywords: ["calendar", "term", "semester", "dates", "academic year", "current term"],
    countKey: "semesters",
    countLabel: "terms",
  },
  {
    id: "departments",
    title: "Departments",
    group: "Academics",
    to: "/ops/departments",
    summary: "Academic departments inside an institute, each with a Head of Department.",
    capabilities: ["Create, edit and delete departments", "Assign an HoD", "See subjects, batches and staff inside"],
    dependsOn: ["Institutes", "Faculty (for the HoD)"],
    feeds: ["Subjects", "Batches", "Programs", "HoD portal scope"],
    keywords: ["department", "hod", "head of department", "dept"],
    countKey: "departments",
    countLabel: "departments",
  },
  {
    id: "subjects",
    title: "Subjects",
    group: "Academics",
    to: "/ops/subjects",
    summary:
      "The unit students actually study. Each subject holds its setup (credits, type, outcomes, Bloom targets), its content tree and its assessments.",
    capabilities: [
      "Create subjects under a department",
      "Author chapters, topics and materials",
      "Build flashcards, practice sets and assessments (including Viva Voce)",
      "Set the teaching team and per-batch teachers",
      "Link the subject to the student Academic Agent",
    ],
    dependsOn: ["Departments", "Faculty", "Batches"],
    feeds: ["Student Academic Agent", "Practice and assessment results", "All academic reports"],
    keywords: ["subject", "course", "chapter", "topic", "material", "flashcard", "practice", "assessment", "bloom", "credits"],
    countKey: "subjects",
    countLabel: "subjects",
  },
  {
    id: "assignments",
    title: "Assignments",
    group: "Academics",
    to: "/ops/assignments",
    summary:
      "The grid that connects people and cohorts to subjects: teaching teams, per-batch teachers, batch enrolment, HoDs and deans.",
    capabilities: [
      "Add or remove teachers on a subject",
      "Enrol a batch into a subject and set that batch's teachers",
      "Bulk-set a teacher for one batch across subjects",
      "Filter to subjects or batches with no teacher assigned",
    ],
    dependsOn: ["Subjects", "Batches", "Faculty"],
    feeds: ["Faculty portal", "Student subject visibility", "Teacher columns in reports"],
    keywords: ["assignment", "assign", "teacher", "faculty", "teaching team", "batch teacher", "enrol", "enroll"],
  },
  {
    id: "tutor",
    title: "AI Tutor",
    group: "Academics",
    to: "/ops/tutor",
    summary: "The behaviour of the AI Tutor students talk to — tone, strictness, scope and subject-level overrides.",
    capabilities: ["Set institution-wide tutor defaults", "Override per department or subject", "Control what the tutor may answer"],
    dependsOn: ["Subjects (for overrides)"],
    feeds: ["Student AI Tutor in Learn, materials and focus mode"],
    keywords: ["tutor", "ai", "chat", "assistant", "prompt", "persona"],
  },
  {
    id: "faculty",
    title: "Faculty & staff",
    group: "People",
    to: "/ops/faculty",
    summary:
      "Everyone who works in the portals: faculty, HoDs and deans. Staff can belong to several institutes and several departments.",
    capabilities: [
      "Create staff with designation, campuses, institutes and departments",
      "Edit teaching assignments from the staff page",
      "Delete with a dependency check that lists affected subjects and batches",
    ],
    dependsOn: ["Institutes", "Departments"],
    feeds: ["Assignments", "Faculty / HoD / Dean portals", "Teacher names in every report"],
    keywords: ["faculty", "staff", "teacher", "hod", "dean", "roles", "people"],
    countKey: "users",
    countLabel: "staff",
  },
  {
    id: "batches",
    title: "Batches",
    group: "People",
    to: "/ops/batches",
    summary:
      "Student groups for an intake. A batch can be linked to a program, span several terms, and keep its own subjects, students and release rules.",
    capabilities: [
      "Create batches with type Core, Elective, Remedial or Other",
      "Tie each batch to one or more academic terms, and filter the list by term",
      "Continue a batch into the next term, carrying students, subjects and teachers",
      "Enrol subjects and students",
      "Choose content release: Open, Sequential or Scheduled",
    ],
    dependsOn: ["Departments", "Programs", "Calendar (for the term)"],
    feeds: ["Student subject access", "Assignments", "Reports"],
    keywords: ["batch", "cohort", "year", "term", "semester", "rollover", "release", "sequential", "scheduled", "core", "elective", "remedial"],
    countKey: "batches",
    countLabel: "batches",
  },
  {
    id: "students",
    title: "Students",
    group: "People",
    to: "/ops/students",
    summary:
      "Every learner, their profile and their batch memberships. A student can belong to more than one batch.",
    capabilities: [
      "Create and edit student details",
      "Add a student to several batches",
      "See the combined subjects and teachers a student gets",
    ],
    dependsOn: ["Batches"],
    feeds: ["Student Academic Agent login", "All cohort and performance reports"],
    keywords: ["student", "learner", "enrolment", "roll number", "multiple batches"],
    countKey: "students",
    countLabel: "students",
  },
  {
    id: "structure",
    title: "Structure",
    group: "Insights",
    to: "/ops/structure",
    summary: "A single tree of the whole institution — institutes, departments, programs, batches and subjects.",
    capabilities: ["Expand the hierarchy top to bottom", "Spot missing links quickly", "Jump to any record"],
    dependsOn: ["Everything above"],
    feeds: ["Your own sanity check before go-live"],
    keywords: ["structure", "tree", "hierarchy", "overview", "map"],
  },
  {
    id: "reports",
    title: "Reports",
    group: "Insights",
    to: "/ops/reports",
    summary: "Configuration and readiness reporting: what is set up, what is missing, and where the gaps are.",
    capabilities: ["Check readiness of the chain students depend on", "Review counts by institute and department", "Find unassigned records"],
    dependsOn: ["Everything above"],
    feeds: ["Go-live decisions"],
    keywords: ["report", "readiness", "gaps", "coverage", "analytics"],
  },
  {
    id: "audit",
    title: "Audit log",
    group: "Insights",
    to: "/ops/audit",
    summary: "Every create, edit and delete in the portal, searchable and filterable by module, action and date.",
    capabilities: ["Search and filter the full history", "Sort newest or oldest", "See dependency counts recorded at delete time"],
    dependsOn: ["Nothing — it records everything automatically"],
    feeds: ["Recent activity dialogs on each module page"],
    keywords: ["audit", "log", "history", "activity", "who changed", "trail"],
  },
  {
    id: "settings",
    title: "Settings",
    group: "Insights",
    to: "/ops/settings",
    summary: "Portal-level preferences, including resetting the workspace back to demo data.",
    capabilities: ["Portal preferences", "Reset to demo data"],
    dependsOn: ["Nothing"],
    feeds: ["The whole workspace"],
    keywords: ["settings", "reset", "demo data", "preferences"],
  },
  {
    id: "import-setup",
    title: "Bulk structure import",
    group: "Bulk import",
    to: "/ops/setup/import",
    summary:
      "One workbook that creates institutes, departments, programs, batches, subjects, faculty and their assignments in dependency order.",
    capabilities: ["Download each sheet's template", "Upload and review before committing", "Deduplicate by name"],
    dependsOn: ["Nothing — it can start from an empty institution"],
    feeds: ["Every structural module at once"],
    keywords: ["import", "bulk", "excel", "template", "upload", "structure", "workbook"],
  },
  {
    id: "import-modules",
    title: "Per-module bulk import",
    group: "Bulk import",
    to: "/ops/students/import",
    summary:
      "Each module has its own importer and template — institutes, departments, programs, subjects, faculty, batches and students.",
    capabilities: [
      "Download a template pre-filled with current data or blank",
      "Use dropdowns so names always match existing records",
      "Re-upload to update in place",
    ],
    dependsOn: ["The records referenced in the dropdowns"],
    feeds: ["The module you import into"],
    keywords: ["import", "template", "dropdown", "students import", "faculty import", "bulk upload", "xlsx"],
  },
];

export const conceptArticles: ConceptArticle[] = [
  {
    id: "hierarchy",
    title: "How the hierarchy fits together",
    summary: "Partner → campuses → institutes → departments, with programs, batches, subjects, faculty and students linked at the correct level.",
    body: [
      "The partner is the root: one client university, one set of branding and grading rules, and a short partner code (for example KLU).",
      "A campus sits directly under the partner. A university with several campuses gets one record each, and every campus code extends the partner code — KLU-MAIN, KLU-CITY.",
      "An institute (a college or school) belongs to one campus and has a dean. Departments sit under institutes and have a Head of Department.",
      "A program stores both its institute and department. A batch belongs to one department, may point to one program, and can span several academic terms.",
      "Subjects belong to a department and can serve several batches. Students have one home department, may point to one program, and can join several batches, including batches outside that department.",
      "Build top-down. Anything you create before its parent exists will have to be re-linked later.",
    ],
    keywords: ["hierarchy", "structure", "parent", "order", "setup order", "tree", "campus"],
    links: [
      { label: "Structure tree", to: "/ops/structure" },
      { label: "Campuses", to: "/ops/campuses" },
      { label: "Institutes", to: "/ops/institutes" },
    ],
  },
  {
    id: "teaching-teams",
    title: "Teaching teams and per-batch teachers",
    summary: "A subject has a team of teachers; each enrolled batch can have its own teachers from that team.",
    body: [
      "Every subject has a teaching team — as many teachers as you like, all equal. This is who is associated with the subject overall.",
      "Separately, each batch enrolled in that subject can have its own teachers. That is who actually teaches that group.",
      "If a batch has no teachers set, the portal shows 'No teacher assigned' in red rather than silently falling back. That is a gap you should fill, not a display bug.",
      "Assignments is the fastest place to do this: every subject row lists its enrolled batches with their own teacher picker, plus an 'Add batch' dropdown.",
    ],
    keywords: ["teacher", "faculty", "team", "multiple teachers", "no teacher assigned", "per batch", "co-teacher"],
    links: [{ label: "Assignments", to: "/ops/assignments" }],
  },
  {
    id: "staff-scope",
    title: "Staff across multiple institutes and departments",
    summary: "One staff record can belong to several institutes and several departments.",
    body: [
      "When you create or edit a staff member you enter their designation (the title used at your institution), then one or more campuses, institutes and departments. There is no role to pick — everyone added here is faculty.",
      "A Head of Department or Dean tag appears only once you assign that person to the post: pick the HoD on the department page, or add a dean on the institute page. Bulk uploads do the same through the HoD email column on the Departments sheet and the Dean email column on the Institutes sheet — the Role column on the Faculty sheet is read-only information.",
      "The department list is filtered by the institutes you picked, so you cannot attach someone to a department outside their institutes.",
      "Their scope in the Dean, HoD and Faculty portals follows these memberships.",
      "Bulk import supports multiple values in the institute and department columns.",
    ],
    keywords: ["staff", "institute", "department", "multiple", "scope", "roles", "dean", "hod"],
    links: [{ label: "Faculty & staff", to: "/ops/faculty" }],
  },
  {
    id: "multi-batch",
    title: "Students in multiple batches",
    summary: "Memberships are additive: subjects are combined and the most generous release rule wins.",
    body: [
      "Adding a student to a second batch does not move them — they now belong to both.",
      "Their subject list is the union of every batch they belong to, and each subject shows which batch it came from.",
      "If two batches disagree on content release, the student gets the most generous outcome. An open batch beats a sequential one.",
      "Teachers are resolved per subject: the per-batch teachers for the batch the subject came from, otherwise the subject's team.",
      "The Programs view stays department-based — it is not recomputed per batch.",
      "Reporting counts a student once, regardless of how many batches they belong to. Deleting a batch only detaches that one membership.",
    ],
    keywords: ["multiple batches", "student", "enrolment", "union", "subjects", "release", "programs"],
    links: [{ label: "Students", to: "/ops/students" }],
  },
  {
    id: "batch-types-release",
    title: "Batch types and content release",
    summary: "Core, Elective, Remedial or Other — and Open, Sequential or Scheduled release.",
    body: [
      "Batch type describes what the cohort is for: Core is the main programme group, Elective is an opt-in group, Remedial is catch-up, Other is anything else.",
      "Content release controls how a student moves through a subject. Open unlocks everything. Sequential unlocks the next Learn tab only after the previous one is finished, and Practice and Assessments only open once the linear path is complete. Scheduled opens content on dates you choose.",
      "Release is set per batch, so the same subject can behave differently for different cohorts.",
    ],
    keywords: ["batch type", "core", "elective", "remedial", "release", "open", "sequential", "scheduled", "unlock"],
    links: [{ label: "Batches", to: "/ops/batches" }],
  },
  {
    id: "content-model",
    title: "What sits inside a subject",
    summary: "Chapters → topics → materials, plus flashcards, practice sets and assessments.",
    body: [
      "A subject's content tree is chapters, then topics inside them, then materials (documents, videos, interactive lessons) inside topics.",
      "Flashcards, practice sets and assessments hang off the same subject and can be scoped to topics.",
      "Subject setup also carries credits, type, description, learning outcomes and Bloom's targets — those targets drive the Bloom breakdowns students see on results.",
      "Nothing reaches students until the subject is linked to the Academic Agent.",
    ],
    keywords: ["chapter", "topic", "material", "content", "flashcard", "practice", "assessment", "bloom", "outcomes"],
    links: [{ label: "Subjects", to: "/ops/subjects" }],
  },
  {
    id: "practice-viva",
    title: "Adaptive practice and Viva Voce",
    summary: "Practice adapts to the learner; assessments can run as a spoken Viva Voce interview.",
    body: [
      "Practice tests adapt question by question using a hybrid ability model, so two students on the same set see different difficulty paths.",
      "Results show Bloom levels and equal-weight topic rails, followed by a 'what to do next' plan that links straight to the right materials and a preselected practice set.",
      "An assessment can be configured as a Viva Voce: an AI examiner asks questions aloud, the student answers by speaking, and the report scores the spoken answers.",
      "Both publish into the student Academic Agent along with the rest of the subject.",
    ],
    keywords: ["adaptive", "practice", "viva", "voce", "oral", "spoken", "irt", "elo", "next steps", "results"],
    links: [{ label: "Subjects", to: "/ops/subjects" }],
  },
  {
    id: "publishing",
    title: "Publishing a subject to the Academic Agent",
    summary: "Linking a subject is what makes it appear for students.",
    body: [
      "In a subject's Setup tab, the 'Academic Agent subject' picker links your subject to the student experience.",
      "Linking publishes the chapters, topics, materials, flashcards and practice configuration into the student app.",
      "Until a subject is linked, students enrolled in it will not see it — even if everything else is correct.",
    ],
    keywords: ["publish", "link", "academic agent", "student app", "visible", "not showing"],
    links: [{ label: "Subjects", to: "/ops/subjects" }],
  },
  {
    id: "bulk-import",
    title: "How bulk import works",
    summary: "Download a template with your current data, edit, re-upload, review, commit.",
    body: [
      "Every template can be downloaded blank or pre-filled with the current data and all its connections, so you can edit rather than retype.",
      "Reference columns use dropdowns backed by a hidden list sheet, so names always match existing records and typos cannot create duplicates.",
      "Multi-value cells (several institutes, departments or batches) are separated by a semicolon.",
      "After upload you get a review step showing what will be created, updated or skipped, with per-row warnings. Nothing is written until you commit.",
      "Matching is by name within the parent record, so re-uploading the same file updates instead of duplicating.",
    ],
    keywords: ["import", "template", "upload", "excel", "xlsx", "dropdown", "dedupe", "review", "commit", "semicolon"],
    links: [
      { label: "Bulk structure import", to: "/ops/setup/import" },
      { label: "Student import", to: "/ops/students/import" },
    ],
  },
  {
    id: "safe-deletes",
    title: "Safe deletes and dependencies",
    summary: "Every delete shows what depends on the record before it goes ahead.",
    body: [
      "Destructive actions run a dependency check first. The dialog groups the result into blockers, records that will be deleted with it, and records that will simply be unlinked.",
      "If there are blockers, you must clear them first. Otherwise you confirm by typing DELETE.",
      "Cascades are explicit: deleting a staff member also removes them from subject teaching teams and per-batch teacher lists rather than leaving a ghost.",
      "The audit log records the dependency counts that applied at the moment of deletion.",
    ],
    keywords: ["delete", "remove", "dependency", "blocked", "cascade", "unlink", "confirm", "safe"],
    links: [{ label: "Audit log", to: "/ops/audit" }],
  },
  {
    id: "roles-portals",
    title: "Roles and portals",
    summary: "Operations, Dean, HoD, Faculty and Student each see a different slice.",
    body: [
      "Operations Admin (this portal) configures everything and is not scoped.",
      "The Dean portal is scoped to the dean's institutes; the HoD portal to their departments; the Faculty portal to the subjects and batches they teach.",
      "Students see only the Academic Agent, limited to the subjects they get through their batches.",
      "Scope comes entirely from the assignments you make here — there is no separate permissions screen.",
      "Roles are earned, not chosen: a staff member becomes an HoD or a dean the moment you assign them to that post, and the tag disappears again when you remove them.",
    ],
    keywords: ["role", "portal", "dean", "hod", "faculty", "student", "permission", "scope", "access"],
    links: [{ label: "Assignments", to: "/ops/assignments" }],
  },
  {
    id: "activity-audit",
    title: "Recent activity and the audit log",
    summary: "Each module has its own activity dialog; the audit log has all of it.",
    body: [
      "Every module list page has a 'Recent activity' button that opens a dialog showing only that module's history.",
      "The Audit Log page shows everything, with search, module and action filters, a date range, sorting and pagination.",
      "Entries record what changed, which record it was, and for deletions how many dependent records were affected.",
    ],
    keywords: ["activity", "audit", "history", "recent", "log", "filter", "search"],
    links: [{ label: "Audit log", to: "/ops/audit" }],
  },
];

export const faqEntries: FaqEntry[] = [
  {
    id: "add-campus",
    question: "The university has more than one campus — how do I set that up?",
    answer: [
      "Open Campuses under Partner and add one record per campus. Type the short part of the code and the portal prefixes it with the partner code automatically, so KLU plus MAIN becomes KLU-MAIN.",
      "Then open each institute and pick its campus. The campus dropdown next to the partner switcher at the top narrows every list — institutes, departments, programs, batches, subjects, staff, students and reports — to that campus.",
      "A campus cannot be deleted while institutes still sit under it; move or delete them first.",
    ],
    keywords: ["campus", "campuses", "multiple campuses", "branch", "campus code"],
    links: [
      { label: "Campuses", to: "/ops/campuses" },
      { label: "Institutes", to: "/ops/institutes" },
    ],
  },
  {
    id: "partner-code",
    question: "What is the partner code used for?",
    answer: [
      "It is the short identifier shown in small grey text under the partner name everywhere, so you always know which client you are in.",
      "It is also the prefix of every campus code, and it appears as an identification column on every bulk import template so an upload can be checked against the right partner.",
    ],
    keywords: ["partner code", "code", "identifier", "short name", "prefix"],
    links: [{ label: "Campuses", to: "/ops/campuses" }],
  },
  {
    id: "campus-terms",
    question: "Two campuses start the semester on different dates. How do I set that up?",
    answer: [
      "Terms are created once for the university, but the dates belong to the campus. Each institute normally inherits those dates and can have its own override when needed.",
      "Each campus also marks its own running term with 'Set active here', so one campus can be in Semester 5 while another is still finishing Semester 4.",
      "A campus you have not set dates for shows 'Not set up for this campus', and that term will not appear in its term dropdown until you do. Pick a campus at the top of the portal to see and change just that campus's calendar.",
    ],
    keywords: ["campus", "term", "semester", "dates", "different dates", "active term", "calendar", "start date", "end date"],
    links: [
      { label: "Calendar", to: "/ops/calendar" },
      { label: "Settings", to: "/ops/settings" },
    ],
  },
  {
    id: "batch-new-term",
    question: "A batch has finished the semester. How do I move it into the new term?",
    answer: [
      "A continuing batch can belong to several academic terms. Open the batch and add the next term while retaining its students, subjects and teachers.",
      "Past terms remain available for history, while the same batch continues in the newly assigned term.",
      "The old term keeps all its results. Students, faculty and admins can still pick that term from the term dropdown to look back at it, but nothing new can be started there.",
    ],
    keywords: ["term", "semester", "rollover", "roll over", "new term", "finished", "promote", "next semester", "history"],
    links: [
      { label: "Batches", to: "/ops/batches" },
      { label: "Calendar", to: "/ops/calendar" },
    ],
  },
  {
    id: "several-deans",
    question: "Can an institute have more than one dean?",
    answer: [
      "Yes. On the institute page, the Leadership card lists every dean, with 'Add a dean' below it.",
      "The first in the list is the primary dean shown in summaries; use 'Make primary' to change that. Removing a dean only removes their reach into that institute — the person stays in the staff directory.",
    ],
    keywords: ["dean", "deans", "multiple deans", "leadership", "institute", "primary"],
    links: [{ label: "Institutes", to: "/ops/institutes" }],
  },
  {
    id: "onboard-new-partner",
    question: "How do I onboard a new partner university?",
    answer: [
      "Organisations are created in Super Admin — open Super Admin from the sidebar and use 'New organisation', then add admins for it there.",
      "The new organisation starts completely empty — nothing is copied from any other client.",
      "Switch to it with the university switcher at the top right, then work down this setup checklist by hand, or use the bulk import templates for each module.",
    ],
    keywords: ["new partner", "new university", "add university", "create client", "onboard", "tenant", "switcher", "organisation"],
    links: [
      { label: "Super Admin", to: "/super" },
      { label: "Bulk structure import", to: "/ops/structure/import" },
    ],
  },
  {
    id: "student-cant-see-subject",
    question: "Why can't a student see a subject?",
    answer: [
      "Walk the chain: the student must be in a batch, the batch must be enrolled in the subject, and the subject must be linked to the Academic Agent.",
      "If all three are true, check the batch's content release rule — Sequential or Scheduled may be holding the content back.",
    ],
    keywords: ["student", "missing subject", "not visible", "cannot see", "access"],
    links: [
      { label: "Students", to: "/ops/students" },
      { label: "Batches", to: "/ops/batches" },
      { label: "Subjects", to: "/ops/subjects" },
    ],
  },
  {
    id: "no-teacher-assigned",
    question: "Why does a batch show 'No teacher assigned'?",
    answer: [
      "The batch is enrolled in the subject but has no teachers of its own. The subject-wide team is not used as a silent fallback for that label.",
      "Fix it from Assignments: find the subject row, open the batch's teacher picker and add the teachers.",
    ],
    keywords: ["no teacher", "unassigned", "red", "batch teacher", "blank"],
    links: [{ label: "Assignments", to: "/ops/assignments" }],
  },
  {
    id: "delete-blocked",
    question: "Why was my delete blocked?",
    answer: [
      "The record has dependants that cannot be safely removed — the dialog lists them under blockers.",
      "Remove or reassign those first, then retry. Items listed as cascading or unlinking do not block you.",
    ],
    keywords: ["delete blocked", "cannot delete", "dependency", "blocker"],
  },
  {
    id: "import-row-failed",
    question: "Why did my import row fail?",
    answer: [
      "Usually a reference that does not exist yet, or a name typed by hand instead of picked from the dropdown.",
      "Import in dependency order: institutes, departments, programs, batches, subjects, faculty, then assignments and students.",
      "For multi-value cells, separate values with a semicolon.",
    ],
    keywords: ["import failed", "error", "row", "warning", "template", "upload"],
    links: [{ label: "Bulk structure import", to: "/ops/setup/import" }],
  },
  {
    id: "move-student",
    question: "How do I move a student between batches?",
    answer: [
      "Open the student and edit their batch memberships. Add the new batch, then remove the old one if they should no longer be in it.",
      "Leaving both attached is valid — the student then gets the combined subjects of both batches.",
    ],
    keywords: ["move student", "transfer", "change batch", "add batch"],
    links: [{ label: "Students", to: "/ops/students" }],
  },
  {
    id: "assign-batch-to-subject",
    question: "How do I enrol a batch into a subject?",
    answer: [
      "Assignments is the fastest route: each subject row has a 'Batches' block with an 'Add batch' dropdown covering every department.",
      "You can also do it from the batch page by adding the subject there — both write the same link.",
    ],
    keywords: ["enrol batch", "add batch", "subject", "assign batch"],
    links: [{ label: "Assignments", to: "/ops/assignments" }],
  },
  {
    id: "multiple-teachers",
    question: "Can several teachers share one subject?",
    answer: [
      "Yes. A subject's teaching team has no limit and all members are equal.",
      "You can then narrow it per batch so each cohort sees only the teachers who actually teach them.",
    ],
    keywords: ["multiple teachers", "co-teach", "share subject", "team"],
    links: [{ label: "Assignments", to: "/ops/assignments" }],
  },
  {
    id: "reset-demo",
    question: "How do I reset everything back to demo data?",
    answer: ["Settings has a 'Reset to demo data' action. It discards your current workspace and restores the seeded demo institution."],
    keywords: ["reset", "demo data", "start over", "clear"],
    links: [{ label: "Settings", to: "/ops/settings" }],
  },
  {
    id: "who-changed",
    question: "How do I find out who changed a record?",
    answer: [
      "Use the 'Recent activity' button on the module page for a focused view, or the Audit Log for the full history with search and filters.",
    ],
    keywords: ["who changed", "audit", "history", "activity", "trace"],
    links: [{ label: "Audit log", to: "/ops/audit" }],
  },
  {
    id: "where-to-start",
    question: "I have a brand new institution — where do I start?",
    answer: [
      "Use the Get started tab and work down the list; it reads live counts so it always reflects where you are.",
      "If you already have the data in a spreadsheet, go straight to Bulk structure import and bring in the whole structure in one pass.",
    ],
    keywords: ["start", "new client", "onboard", "first steps", "checklist"],
    links: [{ label: "Bulk structure import", to: "/ops/setup/import" }],
  },
  {
    id: "practice-not-adapting",
    question: "Why doesn't a practice test look adaptive?",
    answer: [
      "The set needs enough questions spread across difficulty levels and topics for the engine to have somewhere to move.",
      "Check the subject's practice bank and make sure questions are tagged to topics and Bloom levels.",
    ],
    keywords: ["adaptive", "practice", "difficulty", "not adapting", "questions"],
    links: [{ label: "Subjects", to: "/ops/subjects" }],
  },
  {
    id: "tutor-answers",
    question: "Why is the AI Tutor answering off-topic?",
    answer: [
      "Tighten the scope in AI Tutor. You can set institution-wide behaviour and then override it for a department or a single subject.",
      "Inside a lesson the tutor is grounded in the material on screen, so thin material means thin answers.",
    ],
    keywords: ["tutor", "ai", "wrong answer", "off topic", "scope", "prompt"],
    links: [{ label: "AI Tutor", to: "/ops/tutor" }],
  },
];
