# Operations admin form and calendar updates

## What will change

- In **Academic Calendar**, show the active partner’s short code as a small tag beside each institute in the calendar tree.
- In **New institute** and **Edit institute**, replace the single optional Dean picker with an optional multi-select so several deans can be assigned at once.
- In a **Department profile**, add Campus above Institute in the Edit form. Changing Campus will filter the Institute choices to that campus.
- In **Subject → Add/Edit material**, rename “URL or path” to “URL or Link”.
- Keep Faculty and Batch profiles unchanged: their Edit dialogs already include Save buttons, as clarified.

## Behavior

- Saving an institute will persist the complete selected dean list, keep the first selected dean as the primary dean for compatibility, add institute access to newly selected deans, and remove institute access from deans removed through the form when they have no other reason to retain it.
- Dean selection remains optional.
- Department Campus is a parent selector only; the department continues to belong to the selected Institute.

## Verification

- Open the Academic Calendar and confirm every institute row shows the correct partner tag.
- Create and edit an institute with zero, one, and multiple deans; confirm the institute cards/profile reflect the selections.
- Open a department profile, edit it, change Campus, and confirm Institute options update correctly.
- Open the material form and confirm the new “URL or Link” label.
