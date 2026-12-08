# Updated Operations Relations Matrix PDF

## Deliverable
Create a polished, shareable PDF titled **“Academic Agent — Operations Admin Relations Matrix”** using the platform’s purple-led visual identity.

## Contents
1. **Relationship overview**
   - A clear hierarchy diagram for Partner → Campus → Institute → Department.
   - Show Programs, Subjects, Batches, Faculty, Students, Academic Terms, and Assignments at their correct relationship points.

2. **Detailed relations matrix**
   - For every major module pair, document:
     - relationship and cardinality (one-to-one, one-to-many, many-to-many)
     - whether the relationship is required or optional
     - where the assignment is managed
     - important validation and downstream effects
   - Cover Partner, Campus, Academic Term, Institute, Program, Department, Subject, Batch, Faculty, Student, Assignments, content release, Practice, Assessments, and Viva Voce.

3. **Key operating rules**
   - Programs store both Institute and Department.
   - Batches have one Department, an optional Program, multiple Terms, Subjects, and Students.
   - Students have one home Department, an optional Program, and multiple Batches.
   - Faculty can span multiple Campuses, Institutes, Departments, Subjects, and batch-specific teaching teams.
   - Academic Terms are shared at Partner level, with Campus schedules and optional Institute overrides.
   - Dean and HoD are post assignments, not faculty creation roles.
   - Sections are excluded from the current Operations model and noted only as legacy compatibility data.

4. **Legend and implementation notes**
   - Explain direct links, derived links, inherited settings, and assignment/link records in plain language.
   - Include a concise “what changes when this assignment changes” reference for the team.

## Document design
- Landscape-oriented matrix pages for readability, with portrait cover/summary pages where useful.
- Match the current Academic Agent branding: deep purple, white surfaces, and restrained coral, yellow, and green accents.
- Use selectable text, clear page numbering, version date, and a clean print-friendly layout.

## Quality checks
- Verify every relationship against the current implemented model and Setup guide.
- Render every PDF page to an image and inspect for clipping, overlaps, unreadable matrix cells, missing fonts, and incorrect page order.
- Deliver the final PDF in Files with a direct download link.
