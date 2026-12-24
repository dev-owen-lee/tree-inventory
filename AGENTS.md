# Agent instructions (tree-inventory)

Maple Grove Permaculture web portal: React storefront and booking UI (Vercel), Express API and Google Sheets integration (Heroku). Treat this file as the canonical agent playbook; keep it short and link outward for detail.

## Repo map

- `tree-inventory-src/` — application (CRA + CRaco frontend, nested `backend/`)
- `tree-inventory-src/src/` — React pages, components, Redux (`__redux/`), API client (`components/api/api.js`)
- `tree-inventory-src/backend/` — Express `server.js`, Google Sheets utilities, Stripe, admin auth
- `tree-inventory-src/docs/` — product context, audits, PRDs, feature plans
- Repo root `package.json` — Heroku entry (`npm start` runs the backend)

Human-oriented setup and deploy steps: [README.md](./README.md) and [tree-inventory-src/README.md](./tree-inventory-src/README.md).

## Before you change code

1. **Feature or security work** — Read the matching doc under `tree-inventory-src/docs/` (see [docs/README.md](./tree-inventory-src/docs/README.md)). For scoped delivery, start from a PRD in `docs/prd/`.
2. **Domain language** — Skim [tree-inventory-src/docs/CONTEXT.md](./tree-inventory-src/docs/CONTEXT.md) so names match the farm/store/booking model.
3. **Open risks** — Check [tree-inventory-src/docs/AUDIT.md](./tree-inventory-src/docs/AUDIT.md) so you do not reintroduce known gaps (public writes, client-trusted prices, secrets in the frontend bundle).
4. **Surrounding code** — Match existing patterns in the file and its neighbors before introducing new abstractions.

## Change discipline

- **Minimal diff** — Fix the requested problem; avoid drive-by refactors and unrelated formatting.
- **Spacing and type scale** — Do not invent one-off padding, margin, gap, or font-size values (for example `0.62em`, `13px`, `1.18rem`) unless the user asks for a deliberate exception. Build from a small consistent basis: reuse variables and patterns already in scope (`$borderRadius` and other tokens in `tree-inventory-src/src/assets/colors.scss`, `em`/`rem` steps that match the parent or sibling you're editing, existing toolbar/card/control spacing in the same page). When a page needs a new step on the scale, add a named token or shared class there instead of another magic number in a leaf file.
- **SCSS nesting** — Colocated page and component SCSS should nest selectors under the block root (for example `.store-header { h1 { … } }`), not repeat the parent in a separate rule (avoid `.store-header h1`). Keep nesting depth to at most two levels below the block; use a flatter selector when a third level would be required.
- **Repeated UI clusters** — If the same markup and styling cluster appears in more than one place (for example a disclosure bar, sales row, or cart line layout), extract a dedicated component and colocate its SCSS with the rest of the frontend. Wire existing call sites to the shared component; do not copy-paste the cluster for a second or third use.
- **Secrets** — Never commit `.env`, service accounts, or credentials. Do not add admin passwords or private URLs to `REACT_APP_*` (they ship in the public bundle).
- **Trust boundaries** — Admin reads/writes belong on the server behind session auth. Public storefront flows stay unauthenticated unless a PRD says otherwise.
- **Data source** — Live store catalog and inventory come from Google Sheets via the backend, not `store-data.json`.
- **Tests** — Backend: `npm test` from `tree-inventory-src/backend/`. Add or extend tests when changing auth, payments, or sheet mutations.
- **Commits** — Only when the user asks.
- **Docs** — `tree-inventory-src/docs/` and root guides (`README.md`, `AGENTS.md`) are tracked; commit them with related code or in a separate docs commit. Markdown here is intentional, not noise to strip from splits.

## Context engineering (maintainers)

- **Single source** — Put durable rules here or in `tree-inventory-src/docs/`; use `.cursor/rules/` only for always-on or file-scoped nudges.
- **Pointers** — Prefer “read X when doing Y” over pasting long specs into this file.
- **PRDs** — New substantial work: add `docs/prd/prd-<short-name>.md` and link it from `docs/README.md` and `AUDIT.md` when it closes a triage item.
- **CONTEXT** — Update `CONTEXT.md` when domain terms or architecture seams change.

## Quick commands (Windows)

From repo root (backend only):

```text
npm install
npm start
```

Frontend dev (from `tree-inventory-src`):

```text
npm install
npm start
```

Backend tests:

```text
cd tree-inventory-src\backend
npm test
```