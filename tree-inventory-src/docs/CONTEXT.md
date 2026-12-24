# Project context (Maple Grove portal)

Living summary for humans and agents. Update when architecture or domain language shifts.

## Purpose

Public website for Maple Grove Permaculture: online store (pickup/e-transfer and card checkout), events, donations, and rental/booking requests. **`/admin`** is a separate farm-only surface (session login) for confirming e-transfers, coupons, events, and registrations. It is not in the main header nav, but the **footer still links to `/admin`** until that link is removed (see [AUDIT.md](./AUDIT.md)).

## Runtime topology

- **Browser app** — React 18, Redux Toolkit, React Router. Built with CRaco; static deploy on Vercel.
- **API** — Express in `backend/server.js`, deploy on Heroku (also runnable via repo-root `npm start`).
- **System of record (store)** — Google Sheets via backend utilities (`backend/utility/GoogleSheetsAPI.js`). Catalog, inventory, coupons, orders, events, and bookings read/write through the API—not `src/assets/store-data.json` (legacy).

## Frontend landmarks

- **Routing** — `src/App.js` wires Hero, Store, Services, Events, Donate, Admin.
- **Server calls** — `src/components/api/api.js` (`adminFetch` with `credentials: "include"` for admin routes; public store/booking helpers elsewhere).
- **Store state** — `src/__redux/slices/StoreSlice.js` loads catalog, pickup locations, and **advertised** coupons from the API. Cart lines and applied coupons persist in browser `localStorage` and restore on load; checkout reads those same applied coupons. Catalog state starts as `emptyStoreData` until `fetchStoreData` succeeds (`storeDataStatus`); on failure the storefront shows an error with retry instead of bundled sample rows from `BaseStoreData.js`.
- **Storefront layout** — `/store` is catalog-first: a short store header, optional sales strip, sticky search/category/sort/in-stock toolbar, and a page-scrolling product grid. Desktop categories are chips; phone and tablet use a category select. The sales strip shows each advertised coupon code with its short description on desktop and phone. Cart (`/store/review-cart`), checkout (`/store/checkout`), and thank-you (`/thank-you`) are separate pages without the old welcome block. Checkout uses the same light card layout as cart, lists the cart items, and offers e-transfer or credit card as two choices. A cart icon with item count lives in the site header on public pages. The plant guarantee, spring pickup copy, and pickup locations stay available from **Pickup, Guarantee, and Sale Details** on catalog, cart, and checkout. Catalog sales stay in the sales strip.
- **Booking UI** — `src/pages/Services/` (calendar, quotes, Stripe for rentals). Availability still uses some `REACT_APP_*` iCal URLs client-side today.
- **Transactional email (browser)** — EmailJS (`REACT_APP_EMAILJS_*`) for some checkout/event/booking notifications from the client.
- **Styling** — SCSS colocated with components; shared tokens in `src/assets/colors.scss`.

## Backend landmarks

- **HTTP surface** — Routes in `backend/server.js`: Google Sheets CRUD, Stripe payment intents, rental/booking (`/book`, property quotes), iCal/calendar helpers, admin auth.
- **Sheets** — `backend/utility/GoogleSheetsAPI.js`.
- **Bookings config** — `backend/utility/bookingConfig.js` (properties, bounds, quotes).
- **Admin auth** — `backend/utility/adminAuth.js`: `ADMIN_USERNAME` / `ADMIN_PASSWORD` / `SESSION_SECRET` on the server; signed HttpOnly cookie; `requireAdmin` / `requireAdminForPrivateEvents`. Routes: `POST /admin/login` (rate-limited), `POST /admin/logout`, `GET /admin/session`.
- **CORS** — Allowlist in `server.js` (`maplegrovepermaculture.com`, `www`, a Vercel preview host, `localhost:3000`, plus optional `CORS_ORIGINS`); `credentials: true` for cookies.

## Trust boundaries (current code)

- **Public (no session)** — Store catalog, pickup locations, advertised coupons list, server-priced store card complete and e-transfer submit, booking payment log, event registration, booking requests, coupon **lookup-by-code** for cart apply, store card PaymentIntent priced on the server from cart lines and coupon codes, donation Stripe amount from the donor. Legacy `add-report`, `update-inventory`, and `add-pending-etransfer` return 403.
- **Admin (session cookie)** — Pending e-transfers, confirm/remove orders, restock inventory on cancel, full coupon list, add coupon, order details, private events list, event registrations, gratuity links, add event.
- **Residual risks** — E-transfer stock griefing, donation/booking/event payment trust, secrets in the frontend bundle (iCal URLs), dev/test HTTP routes, git history leaks: [AUDIT.md](./AUDIT.md).

## Environment configuration

- **Frontend** — `tree-inventory-src/.env*`: `REACT_APP_BACKEND_URL`, Stripe publishable key, EmailJS, Maps-related keys, calendar/iCal URLs. Only intentionally public values belong here.
- **Backend** — `tree-inventory-src/backend/.env`: Google service account, Stripe secret, admin credentials, `SESSION_SECRET`, optional `CORS_ORIGINS`, `ADMIN_SESSION_MS`.
- Never commit `.env`, `credentials.json`, or `service-account.json` (gitignored).

## Naming habits in code

- **Pickup locations** — Fulfillment options for the store.
- **E-transfer orders** — Pending payment path; admin confirms before treating as paid.
- **Coupons** — Sheet column `ADVERTISED`; public `GET /google-sheets/valid-coupons` returns advertised only; cart uses `POST /google-sheets/lookup-coupon`; admin sees all via `GET /google-sheets/coupons`.
- **Events** — Public routes hide private events; `includePrivate=true` (with session) for admin.

## Related docs

- Security and backlog: [AUDIT.md](./AUDIT.md)
- Owner pre-deploy checklist: [PRE_DEPLOY.md](./PRE_DEPLOY.md)
- Admin login PRD (mostly implemented): [prd/prd-backend-admin-login.md](./prd/prd-backend-admin-login.md)
- Doc index: [README.md](./README.md)