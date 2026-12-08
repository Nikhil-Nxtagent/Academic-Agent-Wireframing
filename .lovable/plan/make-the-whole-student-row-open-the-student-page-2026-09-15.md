# Make the whole student row open the student page

The student page itself works — opening `/ops/students/stu_1` directly renders the full profile, and
there are no errors. The problem is the click target: only the small name text is a link, so clicking
anywhere else on the row (the email line, the batch badge, blank space) does nothing. There is also
no visual cue that a row is openable.

## Changes to the Students list

- Make the entire row a clickable surface that opens that student's page, with a hover highlight and a
  chevron on the right so it's obvious the row can be opened.
- Keep the checkbox, Edit and Delete buttons working as they do now — clicking them must not open the
  page.
- Keyboard users can reach each row and open it with Enter.

## Technical notes

- `src/routes/ops.students.index.tsx`: wrap the row's name/meta block in a `<Link>` that stretches
  across the row (link covers the row area via an absolutely positioned overlay inside a `relative`
  list item), so the name stays a real anchor for middle-click/open-in-new-tab.
- The checkbox and action buttons sit above the overlay (`relative z-10`) and call
  `e.stopPropagation()` so they keep their own behaviour.
- Add `hover:bg-muted/50`, rounded padding and a `ChevronRight` icon to the row; no data or store
  changes.
