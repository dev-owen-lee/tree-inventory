## Maple Grove Permaculture Web Portal

Store catalog and inventory come from **Google Sheets** through the backend API. `src/assets/store-data.json` is legacy and not the live source.

### Docs

- Index: [docs/README.md](./docs/README.md)
- Domain context: [docs/CONTEXT.md](./docs/CONTEXT.md)
- Agent playbook (repo root): [../AGENTS.md](../AGENTS.md)

## Running the project

**Frontend (typical dev):**

1. `cd tree-inventory-src`
2. `npm install`
3. `npm start`

**Backend** (from repo root, or run `node server.js` inside `backend/`):

1. `cd` to repo root `tree-inventory`
2. `npm install`
3. `npm run postinstall` (installs backend deps)
4. `npm start`

Configure `tree-inventory-src/.env*` and `backend/.env` locally; do not commit them.

## Deploying

**Frontend (Vercel):** from `tree-inventory-src`:

```text
npm run build
vercel --prod
```

**Backend (Heroku):** from repo root `tree-inventory`:

```text
heroku login
heroku auth:token
git add .
git commit -m "message"
git push https://heroku:<token>@git.heroku.com/backend-tree-inventory.git main
```

## Tests (backend)

```text
cd backend
npm test
```