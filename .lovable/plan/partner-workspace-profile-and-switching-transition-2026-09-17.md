# Partner workspace profile and switching transition

## Goal
Make the selected Partner University feel like the active workspace for the entire Operations portal—not another filter—while keeping Campus and Academic Term as secondary controls.

## Top bar
- Replace the compact partner button with the selected **Premium identity hub** treatment: a larger logo tile, an explicit “Active partner” label, the full university name, and its partner code.
- Give the partner profile stronger size, border, depth, and spacing than the Campus and Academic Term controls.
- Keep Campus and Academic Term immediately after it as smaller labelled scope controls, separated visually from the partner identity.
- Preserve breadcrumbs, Operations branding, Settings, existing partner creation, campus creation, and term-summary behavior.
- Adapt the same hierarchy for narrower desktop and mobile widths without covering or truncating essential controls.

## Partner menu
- Rename the menu context to **Switch partner workspace**.
- Show each university with its identity mark, full name, partner code, website/status, and a clear selected state.
- Keep **Add a new university** in the menu.
- Selecting the already-active partner closes the menu without showing a transition.

## Frosted workspace transition
- After a different partner is selected, close the menu and cover the portal content with a full-viewport frosted-glass veil.
- Center the destination university’s logo, name, code, and a concise “Switching partner workspace” status with restrained progress motion.
- Keep the veil visible for at least 3 seconds.
- Remove it only when both conditions are true: the 3-second minimum has elapsed, and the selected partner has propagated through the store and the newly scoped page has rendered. If readiness takes longer, the veil remains until completion.
- Reset Campus to **All campuses** as today; the campus and academic-term controls then refresh from the new partner.
- Block interaction during the transition, preserve the current route, prevent overlapping switches, and respect reduced-motion preferences.
- Add accessible status text and busy-state semantics so the transition is understandable without relying on animation.

## Technical details
- Coordinate switching through the Operations shell so the loading veil survives the partner-context update and covers the sidebar, top bar, dialogs, and page content consistently.
- Use a minimum-duration timer plus a render-readiness signal tied to the selected partner ID; clean up timers if the shell unmounts.
- Use the project’s semantic colors, shadows, and existing controls; add reusable semantic glass/shadow tokens only if the current tokens cannot express the selected design.
- Do not introduce artificial network requests or change partner, campus, term, or persistence data models.

## Verification
- Test switching between KLU University and SRM University from multiple Operations pages.
- Confirm the veil lasts at least 3 seconds, shows the destination identity, and clears only after the new partner content is rendered.
- Confirm Campus resets, term context updates, the route stays unchanged, and rapid/repeated clicks cannot create stale state.
- Check wide desktop, narrower desktop, and mobile navigation; verify keyboard use, reduced motion, no overlap, and no console/build errors.
