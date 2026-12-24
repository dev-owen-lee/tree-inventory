# tree-inventory

Monorepo for the **Maple Grove Permaculture** public site: store, events, donations, and rental/booking flows.

## Layout

- **`tree-inventory-src/`** — React app (deployed to Vercel) and Express API in `tree-inventory-src/backend/` (deployed to Heroku).
- **Root `package.json`** — Heroku process: installs backend deps and runs `server.js` on port 8080.

Store catalog and inventory are loaded from **Google Sheets** through the API (legacy `store-data.json` is not the live source).

## Getting started

Detailed run and deploy commands: [tree-inventory-src/README.md](./tree-inventory-src/README.md).

Typical local work:

1. Install and run the **frontend** from `tree-inventory-src` (`npm install`, `npm start`).
2. Run the **API** from the repo root (`npm install`, `npm start`) or from `tree-inventory-src/backend`.
3. Configure env files locally (never commit them). Frontend uses `tree-inventory-src/.env*`; backend uses `tree-inventory-src/backend/.env`.

## Documentation

- **Working in the repo (humans and agents):** [AGENTS.md](./AGENTS.md)
- **Product specs, security triage, PRDs:** [tree-inventory-src/docs/README.md](./tree-inventory-src/docs/README.md)
- **Domain terms and architecture:** [tree-inventory-src/docs/CONTEXT.md](./tree-inventory-src/docs/CONTEXT.md)

## AI tooling

- **Cursor** — Project rules live in [`.cursor/rules/`](./.cursor/rules/).
- **Claude Code** — [CLAUDE.md](./CLAUDE.md) points at `AGENTS.md`.