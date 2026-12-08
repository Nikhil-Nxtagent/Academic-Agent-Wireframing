# Backend handoff pack

Everything a backend engineer needs to build the database and API for this app.
These are **specification documents only** — no backend is provisioned, no migration is
applied, and the app continues to run on its local demo store.

| File | What it is |
|---|---|
| [`data-model.md`](./data-model.md) | Every table, column, natural key, and how it maps to the current TypeScript types |
| [`erd.md`](./erd.md) | Relationship diagrams grouped by domain, plus the read paths that must stay fast |
| [`api-contract.md`](./api-contract.md) | Endpoint list per screen, with which ones must be server-side RPCs |
| [`access-control.md`](./access-control.md) | Role matrix and the non-negotiable security rules |
| [`schema.sql`](./schema.sql) | Ready-to-run Postgres DDL: enums, tables, grants, indexes, RLS policy starters |
| [`seed.sql`](./seed.sql) | Optional demo seed mirroring the partner institution in the current demo |
| [`migration-notes.md`](./migration-notes.md) | Phased cutover plan and the three files in the frontend that change |

## Read in this order

1. `data-model.md` — the shape of the world
2. `erd.md` — how it connects
3. `schema.sql` — run it (after review) on a scratch database
4. `access-control.md` — before writing a single policy
5. `api-contract.md` — build endpoints screen by screen
6. `migration-notes.md` — plan the swap with the frontend team

## Ground rules

- Every tenant-scoped table carries `institution_id`; that is the RLS key.
- Roles live in `user_roles`, never on a profile row.
- Grading and assessment windows are enforced server-side; answer keys never reach a
  student session.
- Bulk imports upsert by natural key so retried chunks cannot duplicate records.
