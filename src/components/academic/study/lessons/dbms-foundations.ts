import type { Lesson } from "./lesson-types";

/* ------------------------------------------------------------------ */
/* Topic 1 — Data vs information                                       */
/* ------------------------------------------------------------------ */

const dataVsInformation: Lesson = {
  subjectId: "dbms",
  topicId: "dbms-c0-t0",
  title: "Data vs information",
  readingMin: 12,
  intro:
    "Every database course starts here for a reason: if you cannot say precisely what separates raw data from information, every later decision — schema design, indexing, reporting — becomes guesswork. This lesson makes that boundary concrete.",
  outcomes: [
    "State the difference between data, information, knowledge and insight",
    "Identify what a piece of context adds to a raw value",
    "Explain why a DBMS stores data but is designed to produce information",
    "Spot the three properties that make information useful: accuracy, timeliness, relevance",
  ],
  sections: [
    {
      id: "s1",
      title: "1 · The one-sentence definition",
      summary: "Data is recorded fact. Information is data placed in context to answer a question.",
      blocks: [
        {
          kind: "prose",
          id: "s1-p1",
          text: "Look at the value 38. On its own it is a number — nothing more. It is *data*: a recorded fact with no attached meaning. Now attach context: \"body temperature, 38 °C, measured at 09:00 for patient P-114.\" The same value now answers a question a doctor is actually asking, and it can drive a decision. That is *information*.",
        },
        {
          kind: "keyPoints",
          id: "s1-k1",
          title: "The chain",
          points: [
            "Data — raw, unorganised, context-free recorded facts (38, \"Kumar\", 2026-04-11).",
            "Information — data processed and given context so it answers a question.",
            "Knowledge — information combined with experience and patterns over time.",
            "Insight — knowledge that changes what you decide to do next.",
          ],
        },
        {
          kind: "diagram",
          id: "s1-d1",
          caption: "The value chain every database system exists to move you along",
          flow: ["Raw data", "+ Context", "Information", "+ Experience", "Knowledge", "Decision"],
        },
        {
          kind: "callout",
          id: "s1-c1",
          tone: "tip",
          title: "The test that always works",
          text: "Ask: \"What question does this answer?\" If you cannot name a question, you are holding data, not information.",
        },
      ],
    },
    {
      id: "s2",
      title: "2 · Context is what does the work",
      summary: "Four kinds of context turn a value into something you can act on.",
      blocks: [
        {
          kind: "interactive",
          id: "de1-i1",
          variant: "dataExplorer",
        },
        {
          kind: "exercise",
          id: "ex-dvi-2",
          title: "Exercise 2 — same data, different question",
          intro: "Nothing about the stored data changes here. Only the question changes — and with it, the information you get back.",
          tableName: "students",
          starterQuery: "SELECT name, city FROM students;",
          mode: "plain",
          tasks: [
            { prompt: "The **Hyderabad** cohort: name and city.", solution: "SELECT name, city FROM students WHERE city = 'Hyderabad';", hint: "WHERE city = 'Hyderabad'." },
            { prompt: "The **fee-due list**: name and fee_status of everyone who has not paid.", solution: "SELECT name, fee_status FROM students WHERE fee_status = 'Due';" },
            { prompt: "**CSE ranking**: name, branch and score for CSE students, highest score first.", solution: "SELECT name, branch, score FROM students WHERE branch = 'CSE' ORDER BY score DESC;", hint: "Combine WHERE with ORDER BY." },
            { prompt: "**Eligible for the scholarship**: name, credits and fee_status where credits are 20 or more *and* fees are paid.", solution: "SELECT name, credits, fee_status FROM students WHERE credits >= 20 AND fee_status = 'Paid';", hint: "Join two conditions with AND." },
          ],
        },
        {
          kind: "prose",
          id: "s2-p1",
          text: "Context is not vague. In practice it is four specific things a database is built to record alongside the value itself.",
        },
        {
          kind: "table",
          id: "s2-t1",
          caption: "The four contexts, applied to the value 38",
          columns: ["Context", "What it answers", "Example"],
          rows: [
            ["Meaning", "What is this a measurement of?", "Body temperature in °C"],
            ["Subject", "Who or what does it belong to?", "Patient P-114"],
            ["Time", "When was it true?", "09:00 on 11 Apr 2026"],
            ["Unit / scale", "How should it be compared?", "Celsius, not Fahrenheit"],
          ],
        },
        {
          kind: "prose",
          id: "s2-p2",
          text: "Notice that each of those four is a *column* in a well-designed table. Schema design is, quite literally, the act of deciding which context you will store permanently. Anything you leave out is context your users must supply from memory — and memory does not survive staff turnover.",
        },
        {
          kind: "callout",
          id: "s2-c1",
          tone: "warn",
          title: "The classic failure",
          text: "A column named amount with no currency and no timestamp. The values are perfectly stored and completely useless — you cannot compare, total or audit them.",
        },
        {
          kind: "checkpoint",
          id: "s2-cp1",
          question: "A spreadsheet cell contains 4500. Which single addition most turns it into information?",
          options: [
            {
              text: "Formatting it in bold",
              why: "Presentation changes how a value looks, never what it means.",
            },
            {
              text: "A column header reading \"Monthly salary (INR), Apr 2026\"",
              correct: true,
              why: "Correct — that one header supplies meaning, unit and time in a single stroke.",
            },
            {
              text: "Sorting the column descending",
              why: "Ordering is processing, but without meaning or unit you are still sorting anonymous numbers.",
            },
            {
              text: "Copying it into a database table with the same column name",
              why: "Moving data does not add context. A badly named column in a database is still a badly named column.",
            },
          ],
        },
      ],
    },
    {
      id: "s3",
      title: "3 · Processing: what actually happens in between",
      summary: "Six operations convert data into information — and every one of them is a SQL feature.",
      blocks: [
        {
          kind: "interactive",
          id: "qp1-i1",
          variant: "queryPlayground",
        },
        {
          kind: "exercise",
          id: "ex-dvi-1",
          title: "Exercise 1 — turn rows into answers",
          intro: "The same eight rows can answer very different questions. Edit the query, press Run, and watch the table redraw. Each task ticks off on its own when your result matches.",
          tableName: "students",
          starterQuery: "SELECT * FROM students;",
          mode: "plain",
          tasks: [
            { prompt: "Find the **name** of each student.", solution: "SELECT name FROM students;", hint: "Replace * with the column you want." },
            { prompt: "Find the **name** and **score** of each student.", solution: "SELECT name, score FROM students;", hint: "Separate columns with a comma." },
            { prompt: "Find the name and score of students **at risk** — score below 60.", solution: "SELECT name, score FROM students WHERE score < 60;", hint: "Add WHERE score < 60." },
            { prompt: "List every student's name and score, **best first**.", solution: "SELECT name, score FROM students ORDER BY score DESC;", hint: "ORDER BY score DESC." },
            { prompt: "Show only the **single lowest scorer** and their score.", solution: "SELECT name, score FROM students ORDER BY score ASC LIMIT 1;", hint: "Sort ascending, then LIMIT 1." },
          ],
        },
        {
          kind: "prose",
          id: "s3-p1",
          text: "\"Processing\" sounds abstract until you list it. There are only a handful of moves, and each one has a direct counterpart in the query language you will spend the rest of this course learning.",
        },
        {
          kind: "table",
          id: "s3-t1",
          columns: ["Operation", "What it does", "SQL counterpart"],
          rows: [
            ["Selection", "Keep only the rows that matter", "WHERE"],
            ["Projection", "Keep only the columns that matter", "SELECT col1, col2"],
            ["Aggregation", "Summarise many rows into one figure", "SUM, AVG, COUNT"],
            ["Grouping", "Summarise per category", "GROUP BY"],
            ["Sorting", "Impose an order that reveals rank", "ORDER BY"],
            ["Joining", "Combine facts from different places", "JOIN"],
          ],
        },
        {
          kind: "code",
          id: "s3-code1",
          language: "sql",
          caption: "Data in, information out — one query does the whole conversion",
          code: `-- Data: 40,000 individual sale rows
-- Question: which region is underperforming this quarter?
SELECT region,
       SUM(amount_inr) AS revenue
FROM   sales
WHERE  sale_date >= '2026-04-01'
GROUP  BY region
ORDER  BY revenue ASC;

-- Result: 5 rows a manager can act on today.`,
        },
        {
          kind: "callout",
          id: "s3-c1",
          tone: "info",
          title: "Why this matters for the rest of the course",
          text: "A DBMS is judged on how cheaply it can run this conversion, repeatedly, on data far too large to hold in memory. Indexing, query optimisation and normalisation all exist to make this one operation fast.",
        },
      ],
    },
    {
      id: "s4",
      title: "4 · What makes information good",
      summary: "Accuracy, timeliness, relevance, completeness — miss one and the rest stops mattering.",
      blocks: [
        {
          kind: "keyPoints",
          id: "s4-k1",
          title: "The four quality attributes",
          points: [
            "Accuracy — the value reflects reality. Enforced by constraints and validation.",
            "Timeliness — it arrives while the decision is still open. Enforced by transactions and refresh rates.",
            "Relevance — it answers the question that was actually asked. Enforced by query design.",
            "Completeness — no silently missing rows or NULLs where a value was required.",
          ],
        },
        {
          kind: "prose",
          id: "s4-p1",
          text: "These are not soft goals. Each maps onto a hard database mechanism you will meet later: accuracy to integrity constraints, timeliness to transaction isolation and commit semantics, completeness to NOT NULL and referential integrity.",
        },
        {
          kind: "callout",
          id: "s4-c1",
          tone: "danger",
          title: "Perfectly accurate, entirely useless",
          text: "A stock-level report that is 100% correct but generated overnight will still let you sell an item you no longer have. Timeliness is not a lesser attribute than accuracy.",
        },
        {
          kind: "checkpoint",
          id: "s4-cp1",
          question: "An analytics dashboard shows last month's figures and is always correct. Sales staff complain it is useless for daily pricing. Which attribute is failing?",
          options: [
            { text: "Accuracy", why: "The figures are stated to be correct, so accuracy is not the failing attribute." },
            { text: "Completeness", why: "Nothing suggests rows are missing — the data covers the whole month." },
            {
              text: "Timeliness",
              correct: true,
              why: "Correct — the information arrives after the decision window has closed. Correct but late is still a failure.",
            },
            { text: "Relevance", why: "Close, but the metric is the right one; the problem is purely when it arrives." },
          ],
        },
      ],
    },
    {
      id: "s5",
      title: "5 · Worked example: a college attendance register",
      summary: "The same records, read two ways.",
      blocks: [
        {
          kind: "prose",
          id: "s5-p1",
          text: "A department records one row per student, per class, per day: student ID, course code, date, present/absent. Over a semester that is roughly 90,000 rows. No human being can read 90,000 rows, and nobody wants to.",
        },
        {
          kind: "table",
          id: "s5-t1",
          caption: "Same rows, two readings",
          columns: ["View", "What you see", "Verdict"],
          rows: [
            ["Raw register", "90,000 present/absent flags", "Data — answers no question"],
            ["Per-student %", "\"S-2214: 61% attendance\"", "Information — triggers a warning letter"],
            ["Per-course trend", "\"CS3102 dropped 14 pts after week 6\"", "Information — triggers a timetable review"],
            ["Pattern over 3 years", "\"Attendance always dips post-midterms\"", "Knowledge — changes how the calendar is planned"],
          ],
        },
        {
          kind: "prose",
          id: "s5-p2",
          text: "Note that the raw register is not worthless — it is the *only* thing that can produce all three of the other rows. This is the central design tension of databases: store facts at the finest grain you can afford, then derive summaries on demand. Store only the summary and you can never ask a new question.",
        },
        {
          kind: "callout",
          id: "s5-c1",
          tone: "tip",
          title: "Design rule worth remembering",
          text: "Store data at the grain of the event. Derive information at the grain of the question.",
        },
        {
          kind: "checkpoint",
          id: "s5-cp1",
          question: "The department proposes storing only the monthly attendance percentage per student, to save space. What is the strongest objection?",
          options: [
            {
              text: "Percentages take more storage than flags",
              why: "They take far less — space is genuinely saved. That is not the problem.",
            },
            {
              text: "New questions can no longer be answered",
              correct: true,
              why: "Correct — you can always compute a percentage from flags, but never recover which specific days were missed. Aggregation is one-way.",
            },
            {
              text: "Percentages are less accurate than flags",
              why: "A correctly computed percentage is accurate; the loss is in detail, not in correctness.",
            },
            {
              text: "SQL cannot compute percentages",
              why: "SQL computes them easily with COUNT and AVG — this is not a technical limitation.",
            },
          ],
        },
      ],
    },
    {
      id: "s6",
      title: "6 · Where the DBMS fits",
      summary: "The system stores data; its whole design is aimed at producing information.",
      blocks: [
        {
          kind: "diagram",
          id: "s6-d1",
          caption: "Every DBMS component, viewed as a step in the data-to-information pipeline",
          flow: ["Application", "Query processor", "Storage manager", "Stored data", "Result set"],
        },
        {
          kind: "prose",
          id: "s6-p1",
          text: "Read that pipeline right-to-left and it is storage. Read it left-to-right and it is information delivery. The storage manager guards the facts; the query processor performs the conversion; constraints protect accuracy; transactions protect timeliness and consistency. Nothing in a DBMS exists outside this frame.",
        },
        {
          kind: "reflection",
          id: "s6-r1",
          title: "Think it through",
          prompts: [
            "Pick any app you used today. Name one screen that shows data and one that shows information. What context does the second one add?",
            "Your college stores 90,000 attendance rows. Name two questions the raw grain can answer that a monthly summary cannot.",
            "Argue the other side: when is it correct to throw away detail and keep only a summary?",
            "Which of the four quality attributes is hardest to guarantee in a system with many concurrent writers, and why?",
          ],
        },
      ],
    },
  ],
  wrapUp:
    "You can now defend the boundary between data and information, name the four contexts that cross it, and point to the DBMS component responsible for each quality attribute. Next you will see why a file system cannot do this job.",
};

/* ------------------------------------------------------------------ */
/* Topic 2 — DBMS vs file systems                                      */
/* ------------------------------------------------------------------ */

const dbmsVsFileSystems: Lesson = {
  subjectId: "dbms",
  topicId: "dbms-c0-t1",
  title: "DBMS vs file systems",
  readingMin: 14,
  intro:
    "Before databases, applications stored their data in ordinary files — and organisations paid for it in six specific, recurring ways. Each of those six failures is the direct reason a DBMS feature exists. Learn the failures and the feature list stops being arbitrary.",
  outcomes: [
    "Name the six classic problems of file-based data processing",
    "Map each problem to the DBMS mechanism that solves it",
    "Explain data redundancy and inconsistency with a concrete example",
    "Judge when a plain file is still the right choice",
  ],
  sections: [
    {
      id: "s1",
      title: "1 · The world before databases",
      summary: "Every department wrote its own program, with its own files.",
      blocks: [
        {
          kind: "prose",
          id: "s1-p1",
          text: "In a file-based system, each application owns its files outright. Admissions keeps students.dat. The library keeps borrowers.txt. Accounts keeps fees.csv. Every one of them stores the student's name and address, because each program was written by a different team at a different time, and nobody was in charge of the whole.",
        },
        {
          kind: "diagram",
          id: "s1-d1",
          caption: "File-based: application and storage are welded together",
          flow: ["Admissions app", "students.dat", "|", "Library app", "borrowers.txt"],
        },
        {
          kind: "callout",
          id: "s1-c1",
          tone: "info",
          title: "The root cause of all six problems",
          text: "The data structure is defined inside the application code, not alongside the data. Change the file format and every program that touches it must be rewritten.",
        },
      ],
    },
    {
      id: "s2",
      title: "2 · The six classic problems",
      summary: "Learn these six and you have learned the motivation for the entire subject.",
      blocks: [
        {
          kind: "interactive",
          id: "fs1-i1",
          variant: "fsVsDbms",
        },
        {
          kind: "exercise",
          id: "ex-fs-1",
          title: "Exercise — find what a file system would let through",
          intro: "This is the same student data as it would live in a spreadsheet: no keys, no constraints, no validation. Query it and find the damage a DBMS would have prevented.",
          tableName: "records",
          starterQuery: "SELECT * FROM records;",
          mode: "integrity",
          tasks: [
            { prompt: "**Redundancy:** show row_id, student_id and city for every copy of student S101. Two rows, two different cities — which one is true?", solution: "SELECT row_id, student_id, city FROM records WHERE student_id = 'S101';", hint: "WHERE student_id = 'S101'." },
            { prompt: "**Impossible values:** find rows whose score is above 100 or below 0. A CHECK constraint would have rejected these on insert.", solution: "SELECT row_id, name, score FROM records WHERE score > 100 OR score < 0;", hint: "Use OR to combine two conditions." },
            { prompt: "**Inconsistent update:** show row_id, student_id and fee_status for S102 — one copy was updated, the other was not.", solution: "SELECT row_id, student_id, fee_status FROM records WHERE student_id = 'S102';" },
            { prompt: "**The report you cannot trust:** list student_id and name of everyone marked Due, ordered by student_id. Count them — is that number reliable?", solution: "SELECT student_id, name FROM records WHERE fee_status = 'Due' ORDER BY student_id ASC;" },
          ],
        },
        {
          kind: "table",
          id: "s2-t1",
          columns: ["Problem", "What goes wrong", "DBMS answer"],
          rows: [
            ["Redundancy & inconsistency", "The same address stored in 3 files; one gets updated", "Normalisation, single source of truth"],
            ["Difficulty of access", "Every new question needs a new program written", "Declarative query language (SQL)"],
            ["Data isolation", "Data scattered across formats that cannot be combined", "Unified schema and joins"],
            ["Integrity problems", "Rules like \"balance ≥ 0\" live in code and get skipped", "Declarative constraints"],
            ["Atomicity failures", "A crash mid-transfer debits one account, credits none", "Transactions, all-or-nothing commit"],
            ["Concurrency anomalies", "Two writers overwrite each other's update", "Locking and isolation levels"],
          ],
        },
        {
          kind: "prose",
          id: "s2-p1",
          text: "There is also a seventh in most textbooks — security — because file permissions are all-or-nothing at the file level, while a DBMS grants rights per table, per column and per row.",
        },
      ],
    },
    {
      id: "s3",
      title: "3 · Redundancy, in detail",
      summary: "Duplication is cheap; disagreement is expensive.",
      blocks: [
        {
          kind: "prose",
          id: "s3-p1",
          text: "Student S-2214 moves house and tells the admissions office. Admissions updates students.dat. The library's borrowers.txt and the accounts department's fees.csv still hold the old address. There is now no correct answer to \"where does S-2214 live?\" — the organisation holds three answers and no way to choose.",
        },
        {
          kind: "callout",
          id: "s3-c1",
          tone: "danger",
          title: "Redundancy is not the disease",
          text: "Storing something twice wastes space, which is cheap. Storing it twice and letting the copies drift apart destroys trust in the whole system, which is not.",
        },
        {
          kind: "prose",
          id: "s3-p2",
          text: "The database answer is to store the address exactly once, in a student table, and have every other table refer to the student by key. That single decision is the seed of normalisation, foreign keys and referential integrity — three topics you will study in depth later.",
        },
        {
          kind: "checkpoint",
          id: "s3-cp1",
          question: "Which change most directly eliminates the inconsistency above?",
          options: [
            {
              text: "Run a nightly script that copies addresses between the three files",
              why: "This is a common real-world patch, but it leaves a window of disagreement every day and fails silently when it breaks.",
            },
            {
              text: "Store the address once and have the other systems reference the student ID",
              correct: true,
              why: "Correct — with a single copy there is nothing to drift. This is the normalisation argument in one sentence.",
            },
            {
              text: "Add a \"last updated\" timestamp to each file",
              why: "It helps you diagnose which copy is stale; it does nothing to prevent staleness.",
            },
            {
              text: "Make all three files read-only except for admissions",
              why: "Now the library cannot record its own data at all — you have traded one failure for another.",
            },
          ],
        },
      ],
    },
    {
      id: "s4",
      title: "4 · Atomicity: the bank transfer",
      summary: "The canonical example, because it is the clearest.",
      blocks: [
        {
          kind: "code",
          id: "s4-code1",
          language: "text",
          caption: "Transferring 5,000 from A to B in a file-based system",
          code: `1. read  A.balance          -> 20,000
2. write A.balance = 15,000     <-- crash here
3. read  B.balance          ->  8,000
4. write B.balance = 13,000

Result after crash: 5,000 has ceased to exist.`,
        },
        {
          kind: "prose",
          id: "s4-p1",
          text: "No amount of careful programming fully fixes this in a file system, because the failure can land between any two instructions, including inside the recovery code you write to fix it. The DBMS answer is to make the whole sequence one *transaction*: either all four steps take effect or none do, guaranteed by a write-ahead log that survives the crash.",
        },
        {
          kind: "keyPoints",
          id: "s4-k1",
          title: "ACID, previewed",
          points: [
            "Atomicity — all or nothing.",
            "Consistency — the database moves from one valid state to another valid state.",
            "Isolation — concurrent transactions do not see each other's half-finished work.",
            "Durability — once committed, it survives a power cut.",
          ],
        },
        {
          kind: "callout",
          id: "s4-c1",
          tone: "tip",
          title: "Why this is the flagship argument",
          text: "Redundancy can be managed with discipline. Atomicity under arbitrary failure genuinely cannot be — it needs system support. This is the single hardest thing to reproduce with plain files.",
        },
      ],
    },
    {
      id: "s5",
      title: "5 · Concurrency: the lost update",
      summary: "Two correct programs, run at once, produce a wrong answer.",
      blocks: [
        {
          kind: "code",
          id: "s5-code1",
          language: "text",
          caption: "Two clerks book the last seat at the same moment",
          code: `Clerk 1: read seats_left -> 1
Clerk 2: read seats_left -> 1
Clerk 1: write seats_left = 0   (booking confirmed)
Clerk 2: write seats_left = 0   (booking confirmed)

Two confirmations. One seat.`,
        },
        {
          kind: "prose",
          id: "s5-p1",
          text: "Neither program has a bug in isolation. The fault is that the read and the write are not protected as a unit. A DBMS solves this with locking or multi-version concurrency control, exposed to you through isolation levels — you declare how much interference you can tolerate and the system enforces it.",
        },
        {
          kind: "checkpoint",
          id: "s5-cp1",
          question: "Which DBMS property is being violated in the double-booking above?",
          options: [
            { text: "Atomicity", why: "Both transactions completed fully — nothing was left half-done. Atomicity held." },
            { text: "Durability", why: "Both writes survived; the problem is that both were allowed, not that one was lost to a crash." },
            {
              text: "Isolation",
              correct: true,
              why: "Correct — clerk 2 read a value that clerk 1 was in the middle of changing. Proper isolation would have serialised them.",
            },
            { text: "Redundancy control", why: "Not an ACID property, and no data was duplicated here." },
          ],
        },
      ],
    },
    {
      id: "s6",
      title: "6 · When a plain file is still right",
      summary: "A DBMS is not free. Know when not to reach for one.",
      blocks: [
        {
          kind: "table",
          id: "s6-t1",
          columns: ["Situation", "Better choice", "Why"],
          rows: [
            ["Application config", "Plain file (JSON/YAML)", "Single writer, tiny, wants to live in version control"],
            ["Append-only server logs", "Flat log files", "Sequential writes, no updates, no concurrent edits"],
            ["Photos, video, PDFs", "Object storage + DB row for metadata", "Blobs bloat a database; the DBMS adds nothing to a byte stream"],
            ["Shared, updated business records", "DBMS", "Concurrency, integrity and querying are all required"],
          ],
        },
        {
          kind: "callout",
          id: "s6-c1",
          tone: "warn",
          title: "The cost side of the ledger",
          text: "A DBMS brings licensing or hosting cost, an administrator, a backup strategy, and a performance floor set by transaction overhead. \"Use a database\" is a judgement, not a reflex.",
        },
        {
          kind: "reflection",
          id: "s6-r1",
          title: "Think it through",
          prompts: [
            "Pick two of the six problems and argue which is more damaging to a university, with reasons.",
            "Your team stores uploaded assignment PDFs. What goes in the database and what does not?",
            "Explain to a non-technical head of department why a nightly sync script is not a fix for inconsistency.",
            "Name a system you have used where the lost-update problem was clearly not handled. What did you see?",
          ],
        },
      ],
    },
  ],
  wrapUp:
    "You can now motivate every major DBMS feature from a concrete file-system failure, and you know when a file is still the honest answer. Next: how a DBMS is actually structured internally.",
};

/* ------------------------------------------------------------------ */
/* Topic 3 — Database architecture                                     */
/* ------------------------------------------------------------------ */

const databaseArchitecture: Lesson = {
  subjectId: "dbms",
  topicId: "dbms-c0-t2",
  title: "Database architecture",
  readingMin: 14,
  intro:
    "Architecture is the answer to one question: which parts of the system can change without breaking the others? This lesson covers the deployment tiers and the internal components, and shows how both are shaped by that single concern.",
  outcomes: [
    "Distinguish one-, two- and three-tier deployment architectures",
    "Name the major internal components of a DBMS and what each owns",
    "Trace a query end-to-end through the engine",
    "Explain why the tier boundary and the component boundary exist",
  ],
  sections: [
    {
      id: "s1",
      title: "1 · Two different meanings of \"architecture\"",
      summary: "Deployment tiers describe where code runs. Internal architecture describes what the engine is made of.",
      blocks: [
        {
          kind: "prose",
          id: "s1-p1",
          text: "Textbooks use the word for two different diagrams, and confusing them costs marks. *Deployment architecture* answers \"how many machines and who talks to whom?\" *Internal architecture* answers \"what modules make up the database engine itself?\" You need both.",
        },
        {
          kind: "keyPoints",
          id: "s1-k1",
          points: [
            "Deployment: one-tier, two-tier, three-tier — about network placement.",
            "Internal: query processor, storage manager, transaction manager — about engine modules.",
            "A third, the three-schema architecture (external / conceptual / internal), gets its own topic next.",
          ],
        },
      ],
    },
    {
      id: "s2",
      title: "2 · Deployment tiers",
      summary: "Each extra tier buys a boundary and costs a network hop.",
      blocks: [
        {
          kind: "interactive",
          id: "ts1-i1",
          variant: "tierSwitcher",
        },
        {
          kind: "table",
          id: "s2-t1",
          columns: ["Tier", "Shape", "Typical use", "Main weakness"],
          rows: [
            ["One-tier", "User, app and DB on one machine", "SQLite in a mobile app, a local dev setup", "No sharing, no remote access"],
            ["Two-tier", "Client app talks straight to the DB server", "Desktop tools, internal admin apps", "DB credentials sit on every client; hard to scale"],
            ["Three-tier", "Browser → application server → DB server", "Essentially all web applications", "More moving parts, more latency"],
          ],
        },
        {
          kind: "diagram",
          id: "s2-d1",
          caption: "Three-tier: the client never touches the database directly",
          flow: ["Browser", "Application server", "Database server", "Disk"],
        },
        {
          kind: "prose",
          id: "s2-p1",
          text: "The three-tier boundary is worth its cost for three reasons: the database is never exposed to the public network, business rules live in one place instead of on every client, and the application tier can be scaled horizontally without touching the database.",
        },
        {
          kind: "checkpoint",
          id: "s2-cp1",
          question: "A college portal is rewritten from a desktop client with embedded DB credentials to a web app. Which tier change happened, and what is the primary gain?",
          options: [
            {
              text: "One-tier to two-tier; the gain is offline access",
              why: "Backwards — a web app requires connectivity, and the original desktop client was already two-tier.",
            },
            {
              text: "Two-tier to three-tier; the gain is that credentials and rules leave the client",
              correct: true,
              why: "Correct — the application server becomes the only holder of database credentials and the single place business rules are enforced.",
            },
            {
              text: "Three-tier to two-tier; the gain is lower latency",
              why: "Removing a tier can reduce latency, but that is the opposite of the migration described.",
            },
            {
              text: "No tier change; only the UI technology changed",
              why: "Introducing a server between client and database is precisely a tier change, not a cosmetic one.",
            },
          ],
        },
      ],
    },
    {
      id: "s3",
      title: "3 · Inside the engine",
      summary: "Four groups of components, each with one job.",
      blocks: [
        {
          kind: "interactive",
          id: "pl1-i1",
          variant: "queryPipeline",
        },
        {
          kind: "table",
          id: "s3-t1",
          columns: ["Component", "Owns", "Example responsibility"],
          rows: [
            ["Query processor", "Turning SQL into an execution plan", "Parsing, rewriting, cost-based optimisation"],
            ["Storage manager", "Getting bytes to and from disk", "Buffer pool, file organisation, index access"],
            ["Transaction manager", "Correctness under failure and concurrency", "Locking, logging, commit and rollback"],
            ["Catalog (data dictionary)", "Metadata about everything else", "Table definitions, statistics, permissions"],
          ],
        },
        {
          kind: "diagram",
          id: "s3-d1",
          caption: "A SELECT statement's journey",
          flow: ["SQL text", "Parser", "Optimiser", "Execution engine", "Buffer pool", "Rows out"],
        },
        {
          kind: "prose",
          id: "s3-p1",
          text: "Trace it once and it sticks. The parser checks syntax and resolves names against the catalog. The optimiser considers alternative plans — index scan versus full scan, which join order — and picks the cheapest using stored statistics. The execution engine runs that plan, asking the buffer pool for pages; the buffer pool returns them from memory if it can, and reads disk only when it must. The transaction manager sits alongside the whole run, taking locks and writing log records.",
        },
        {
          kind: "callout",
          id: "s3-c1",
          tone: "info",
          title: "Why the optimiser exists at all",
          text: "SQL is declarative: you state what you want, never how to get it. That freedom is only useful if something decides the how — and decides it better than you would have. That something is the optimiser.",
        },
      ],
    },
    {
      id: "s4",
      title: "4 · The buffer pool, and why disk shapes everything",
      summary: "A memory read is roughly a hundred thousand times faster than a disk seek.",
      blocks: [
        {
          kind: "interactive",
          id: "sv1-i1",
          variant: "storageViewer",
        },
        {
          kind: "exercise",
          id: "ex-arch-1",
          title: "Exercise — make the engine work hard, then make it lazy",
          intro: "student_id is indexed; nothing else is. Run each query and watch the trace: the plan the engine picks, rows examined, and pages read from disk.",
          tableName: "students",
          starterQuery: "SELECT * FROM students;",
          mode: "engine",
          indexColumn: "student_id",
          tasks: [
            { prompt: "**Index seek:** fetch every column for student S104. Watch the plan flip to an index seek.", solution: "SELECT * FROM students WHERE student_id = 'S104';", hint: "An equality test on the indexed column." },
            { prompt: "**Full scan:** find name and city of everyone whose city ends in 'bad'. A leading wildcard makes the index useless.", solution: "SELECT name, city FROM students WHERE city LIKE '%bad';", hint: "WHERE city LIKE '%bad'." },
            { prompt: "**Sort then cut:** the top three names and scores, highest first. The engine must read everything before it can rank.", solution: "SELECT name, score FROM students ORDER BY score DESC LIMIT 3;" },
            { prompt: "**Narrow projection:** just the student_id of every CSE student — fewer columns returned, same pages read. Why?", solution: "SELECT student_id FROM students WHERE branch = 'CSE';" },
          ],
        },
        {
          kind: "prose",
          id: "s4-p1",
          text: "Databases are designed around one hard fact: data is too large for memory and disk is slow. The buffer pool keeps recently used pages in RAM and evicts the rest. Almost every performance decision in a DBMS — page size, index structure, join algorithm choice — is really a decision about minimising disk pages touched.",
        },
        {
          kind: "keyPoints",
          id: "s4-k1",
          points: [
            "Data moves between disk and memory in fixed-size pages, never single rows.",
            "An index exists to reduce the number of pages read, nothing more.",
            "B+ trees dominate because they keep the tree shallow, so few pages are touched per lookup.",
            "\"Is this query fast?\" almost always reduces to \"how many pages did it read?\"",
          ],
        },
        {
          kind: "checkpoint",
          id: "s4-cp1",
          question: "A query on a large table becomes 50× faster after an index is added. What most likely changed?",
          options: [
            {
              text: "The CPU performed fewer comparisons",
              why: "Comparisons did drop, but CPU was never the bottleneck — waiting on disk was.",
            },
            {
              text: "Far fewer disk pages had to be read",
              correct: true,
              why: "Correct — the index let the engine jump to the matching pages instead of scanning every page of the table.",
            },
            {
              text: "The data was compressed",
              why: "Adding an index does not compress the table; it adds a separate structure.",
            },
            {
              text: "The optimiser was disabled",
              why: "The optimiser is what chose to use the new index. Disabling it would make things worse.",
            },
          ],
        },
      ],
    },
    {
      id: "s5",
      title: "5 · Centralised, client-server and distributed",
      summary: "One more axis: how many machines hold the data itself.",
      blocks: [
        {
          kind: "table",
          id: "s5-t1",
          columns: ["Model", "Data lives", "Strength", "Cost"],
          rows: [
            ["Centralised", "One machine", "Simple, strongly consistent", "Single point of failure, capped by one box"],
            ["Client-server", "One server, many clients", "Shared access with central control", "Server is still the ceiling"],
            ["Distributed", "Partitioned or replicated across nodes", "Scale and fault tolerance", "Consistency and coordination get hard"],
          ],
        },
        {
          kind: "callout",
          id: "s5-c1",
          tone: "warn",
          title: "The distributed tax",
          text: "The moment data lives on more than one machine, you inherit network partitions, replica lag and distributed commit. Do not distribute until a single server genuinely cannot cope.",
        },
        {
          kind: "reflection",
          id: "s5-r1",
          title: "Think it through",
          prompts: [
            "Draw your college portal as a three-tier diagram. Which tier would you scale first on results day, and why?",
            "The optimiser picks a plan you believe is wrong. What information does it have that you do not, and what do you have that it does not?",
            "Explain the buffer pool to someone who has never studied computing, in two sentences.",
            "Argue whether a small department app should ever be deployed two-tier in 2026.",
          ],
        },
      ],
    },
  ],
  wrapUp:
    "You can place any database system on the tier axis, name every internal component and trace a query through it. That vocabulary is what the next topic — the three-schema architecture — builds directly on.",
};

export const DBMS_FOUNDATION_LESSONS: Lesson[] = [
  dataVsInformation,
  dbmsVsFileSystems,
  databaseArchitecture,
];
