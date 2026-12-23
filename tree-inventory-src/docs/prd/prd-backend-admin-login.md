# PRD: Backend admin login

**Implementation note (code):** Session auth, CORS allowlist, advertised-only `valid-coupons`, `lookup-coupon`, and `requireAdmin` routes are in the repo. Still tracked in [../AUDIT.md](../AUDIT.md): footer Admin link, production origin verification, and follow-on payment-trust work.

## Problem Statement

The Maple Grove site has an admin page, but the Heroku API does not check who is calling it. Anyone who finds the API URL can read pending e-transfer orders, event registrations, private events, full order rows, and every coupon code, including unadvertised ones. They can also confirm or delete orders, restore inventory, create coupons, and create events.

The admin screen only hides its UI. The username and password live in the public frontend bundle. Pending orders and event registrations are fetched even before that screen login. The footer also links to `/admin`.

CORS is currently open, so any website can call the API from a browser.

Shoppers still need a public catalog, checkout, event signup, and booking flow. Those public writes are a separate trust problem and stay out of this PRD, except where this work must leave a clean seam for later.

## Solution

Add a real admin login on the server. One shared admin account. The password is checked only on the backend. A successful login sets an HttpOnly session cookie. Admin reads and admin writes require that cookie.

The admin page logs in against the server, loads private data only after login, and no longer ships credentials in the frontend. The footer Admin link is removed. `/admin` still works if you know the URL.

The public coupon list returns advertised coupons only. Applying a code looks up that one code on the server, so unadvertised codes are not dumped to every shopper.

CORS is restricted to the real site origins, with credentials allowed so the admin cookie can be sent.

After this ships, a stranger cannot use the admin APIs. They can still hit public checkout and booking writes until later PRDs close those gaps.

## User Stories

1. As the farm admin, I want to sign in with a username and password that the server checks, so that knowing the admin page URL is not enough to use admin tools.
2. As the farm admin, I want a failed login to show an error and leave me signed out, so that a wrong password does not open admin data.
3. As the farm admin, I want a successful login to keep me signed in for the work session, so that I can confirm orders without signing in on every click.
4. As the farm admin, I want to sign out, so that a shared computer does not keep admin access.
5. As the farm admin, I want the session to expire, so that a forgotten login does not stay valid forever.
6. As the farm admin, I want pending e-transfer orders to load only after I am signed in, so that customer names, emails, and phones are not fetched for a visitor.
7. As the farm admin, I want to confirm selected e-transfer orders only while signed in, so that a stranger cannot mark unpaid orders as paid.
8. As the farm admin, I want to remove a pending order and restore its inventory only while signed in, so that a stranger cannot cancel orders or change stock through the admin tools.
9. As the farm admin, I want to create a coupon only while signed in, so that a stranger cannot add discounts.
10. As the farm admin, I want to see private events in the admin event list only while signed in, so that unpublished events stay unpublished.
11. As the farm admin, I want to load event registrations only while signed in, so that registrant names, emails, and phones stay private.
12. As the farm admin, I want to send gratuity payment links only while signed in, so that a stranger cannot mint Stripe payment links from registrant details.
13. As the farm admin, I want order details used by the cancel-order flow to require a session, so that a stranger cannot pull a full order row by guessing or collecting order IDs.
14. As the farm admin, I want the current admin password to stop working from the public JS bundle after this ships, so that rotating the password actually locks the old one out.
15. As the farm admin, I want `/admin` to keep working without a footer link, so that customers are not invited to the login screen.
16. As a shopper, I want the store catalog, pickup locations, public events, rental listings, and booking calendar to keep working without an account, so that buying and booking stay simple.
17. As a shopper, I want checkout, e-transfer submit, event registration, donations, and booking requests to keep working without an admin login, so that this change does not block sales.
18. As a shopper, I want the store to show advertised coupon codes, so that public sales still work.
19. As a shopper, I want unadvertised coupon codes to stay hidden from the public coupon list, so that private codes are not published to every visitor.
20. As a shopper, I want to apply a valid unadvertised code I was given, so that private coupons still work at checkout.
21. As a shopper, I want an unknown coupon code to fail, so that made-up codes do not change the total.
22. As a shopper, I want public event pages to keep hiding private events, so that unpublished events stay off the public site.
23. As a visitor, I want admin API calls without a session to be rejected, so that opening the Heroku URL in a browser or script does not return customer data.
24. As a visitor on another website, I want that site to be unable to call this API from my browser, so that a random page cannot read or write farm data through CORS.
25. As the farm admin, I want repeated failed logins to slow down, so that password guessing is harder.
26. As the farm admin, I want local development login to work against the local API, so that I can check admin tools before deploy.
27. As the farm admin, I want a short deploy checklist, so that Heroku, Vercel, and the live site are actually locked after the code ships.
28. As a later implementer, I want coupon lookup to already happen on the server, so that the Stripe and totals PRD can reuse that seam instead of inventing a second coupon path.
29. As a later implementer, I want public checkout writes to remain clearly public, so that payment and inventory trust can be fixed in their own PRDs without undoing admin login.

## Implementation Decisions

- One shared admin account. No user table, roles, invite flow, or in-app password change.
- Admin username and password live only in backend environment variables. The password is compared on the server with a timing-safe check. Hashing can wait; the Heroku config is already a secret store, and the Google service account there is the higher-value secret.
- A session secret also lives only on the backend. Login issues a signed HttpOnly cookie. The cookie is not readable from JavaScript. Session lifetime is 12 hours.
- Production cookies use `Secure` and `SameSite=None`, because the site and the Heroku API are different origins. Local cookies can use `SameSite=Lax` when the frontend and API are both localhost.
- New auth endpoints: login, logout, and a session check the admin page can call on load. Login is rate-limited.
- `requireAdmin` middleware protects admin routes. Missing or invalid session returns 401. The route list:
  - Admin reads: pending e-transfers, event registrations, events with private included, full coupon list, order details by ID.
  - Admin writes: confirm orders, remove order, add coupon, add event, create gratuity payment link.
- Public routes stay public: store data, pickup locations, properties, booking bounds, quotes, public events, advertised coupons, coupon lookup by code, image proxy, Stripe config, payment intents, receipt URL, checkout writes, event register, availability, and book.
- `GET` events without the private flag stays public and still filters to public events. `includePrivate=true` requires admin.
- Public coupon list returns advertised coupons only. Cart apply no longer matches against a full in-memory coupon dump. It looks up the typed code on the server and then applies the existing cart-condition check on the client. Server-side price math is not part of this PRD.
- Coupon lookup is a public POST or GET by code. It returns the coupon fields the cart already needs, or a not-found result. It does not list other codes.
- Admin inventory restore during order cancel stays on the existing inventory update route. That route remains public in this PRD because checkout still uses it. The admin cancel flow must send the session cookie on its other admin calls. Closing public inventory writes belongs to the checkout PRD.
- Frontend admin login posts to the backend and sends `credentials: "include"` on admin requests. Frontend env vars for admin username and password are removed.
- Admin page does not fetch pending orders, private events, or registrations until the session check succeeds.
- Footer Admin link is removed. `/admin` remains a reachable route.
- CORS allowlist is enabled with credentials. Allowed origins: `https://maplegrovepermaculture.com`, `https://www.maplegrovepermaculture.com`, the production Vercel hostname, and `http://localhost:3000`. Extra preview origins can be added later if needed.
- No other clients call this API, so there is no API-key or third-party auth path.
- Shared modules to add or change: backend auth helpers and middleware, CORS config, coupon public/admin split, admin login UI, admin API calls, cart coupon apply, footer.
- API contracts:
  - Login accepts username and password, sets the session cookie, returns success or 401.
  - Logout clears the cookie.
  - Session check returns whether the caller is an admin.
  - Protected routes return 401 when the cookie is missing or invalid.
  - Public advertised-coupon list keeps the current coupon field shape, filtered.
  - Coupon lookup accepts a code and returns one coupon or not found.

## Testing Decisions

- A good test checks external behavior: status codes, cookie presence, and response contents. It does not assert middleware internals or cookie signing details.
- Highest seam: the HTTP API. One backend test surface can prove login, logout, session expiry or invalid cookie, 401 on each admin route, public routes still succeeding without a cookie, advertised-only coupon list, coupon lookup, and CORS rejection for a disallowed origin.
- Second seam: the admin page and cart in the browser. Confirm that `/admin` does not load PII before login, login unlocks admin tools, logout locks them again, advertised coupons still show, and a known unadvertised code still applies.
- There is no existing backend test suite. The backend test script is a stub. Prefer a small set of HTTP tests against the auth and coupon routes over UI snapshot tests.
- Manual checks still matter for cookie behavior across the live site origin and the Heroku API, because local localhost cookies do not prove production `SameSite=None` behavior.
- Shopper checkout, event signup, and booking should be smoke-tested so this auth change does not break public writes.

## Out of Scope

These stay on later PRDs. This work should not re-open them except to leave the seams named above.

- Server recomputes Stripe amounts, coupons, tax, and totals from the sheet. Checkout still trusts the browser for price. Target later PRD: store Stripe charges trust the browser. Reuse coupon lookup from this PRD.
- E-transfer checkout writes the order and reduces inventory immediately. Fake checkout can still drain stock. Target later PRD: e-transfer payment confirmation before inventory and sheet writes.
- Public `update-inventory`, `add-report`, and `add-pending-etransfer` remain callable without admin login. Target later PRD: same checkout trust work.
- `/book` still places a calendar hold with no payment check. Event registration still accepts a client-supplied amount paid. Target later PRD: bookings and event signups.
- Broader rate limiting on public write routes. This PRD rate-limits login only.
- Secret cleanup beyond admin credentials: git-history Google OAuth creds, Airbnb iCal URLs in `REACT_APP_`, iCal proxy, removing test calendar and iCal routes. Target later PRD: secrets have leaked.
- Cart persistence, e-transfer Stripe loading bug, stock checks on add-to-cart, product URLs, thank-you page, mobile and other non-auth audit items.
- Multiple admin users, password reset email, 2FA, audit logs, and IP allowlisting.

## Further Notes

### Residual risk after this PRD

Admin data and admin writes require a server session. Public checkout, inventory, event registration, and booking writes remain open. CORS stops other websites in a browser. It does not stop a direct HTTP client. That is accepted until the checkout and booking PRDs.

### Later PRD order, recommended

1. Store Stripe charges trust the browser. Recompute prices and coupons on the server. Reuse coupon lookup.
2. E-transfer checkout should not reduce inventory or treat the order as real until payment is confirmed. Move inventory writes off the public client.
3. Bookings and event signups need the same payment check.
4. Secrets, iCal proxy, and test routes.
5. Remaining store, mobile, and usability items.

### Owner tasks after implementation

Do these after the code is deployed. Commands are for cmd.

1. Choose a new admin password. Do not reuse the password that was in the frontend env.
2. On the Heroku app `backend-tree-inventory`, set backend-only config vars: admin username, admin password, and a long random session secret. Do not put these in Vercel or any `REACT_APP_` var.
3. On Vercel, delete `REACT_APP_ADMIN_USERNAME` and `REACT_APP_ADMIN_PASSWORD` if they are set. Redeploy the frontend after that, so the old values leave the bundle.
4. Confirm the live origins used in the CORS allowlist: apex domain, `www`, and the production Vercel hostname. Tell the implementer if any of those are wrong before deploy.
5. Confirm Heroku has the new vars, then restart or redeploy the backend.
6. Verify login: open `https://www.maplegrovepermaculture.com/admin` or the live apex URL. Old password fails. New password works. Pending orders and event tools load after login.
7. Verify logout, then refresh `/admin`. Admin data should stay hidden.
8. Verify the footer no longer shows Admin.
9. Verify a signed-out request is rejected. In a private window, open the Heroku URL for pending e-transfers. It should not return order rows.
10. Verify the public store: catalog loads, advertised coupons show if any exist, a known private code still applies, checkout still reaches thank-you, event signup still works, a rental availability check still works.
11. Verify CORS at a glance: the live site can call the API. A random other origin should not get a successful credentialed admin response.
12. If login works locally but fails on the live site, check cookie and CORS first: live origin must be on the allowlist, and the API must allow credentials.

### Testing seam to confirm

The intended test seam is the backend HTTP API for auth, admin route protection, and coupon visibility, plus a short browser pass on `/admin` and cart coupon apply. If you want a different seam, say so before implementation.
