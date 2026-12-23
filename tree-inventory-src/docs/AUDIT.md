# Site scan — issues to triage

Estimates assume AI-assisted implementation plus a local check. Not owner wait time, deploy access, or Stripe/Google dashboard clicking unless noted.

PRDs live under `prd/` as `prd-<feature>.md`.

**Last aligned with code:** admin session auth, CORS allowlist, coupon filtering/lookup, gated admin routes, and server-priced store card PaymentIntents are in `backend/server.js`.

## Security

- [x] **Backend admin login.** Shared admin account, server-checked password, HttpOnly session cookie, `requireAdmin` on admin reads/writes, login rate limit. PRD: `prd-backend-admin-login.md`.
  - Residual: direct HTTP clients bypass CORS; public checkout/booking/inventory writes remain open until later PRDs.
- [~] **Admin page and UI exposure.** Login goes through `POST /admin/login`; pending orders and event PII load only when `GET /admin/session` reports signed in; credentials are **not** in the frontend bundle.
  - **Still open:** Footer links to `/admin` (`Footer.js`). PRD called for removing that link.
- [x] **CORS allowlist.** Production origins configured in `server.js` with `credentials: true`.
  - Confirm deploy hostnames stay in the list when Vercel preview/production URLs change.
- [x] **Public coupon exposure.** `valid-coupons` filters to advertised; cart apply uses `lookup-coupon` on the server.
- [x] **Order details gated.** `POST /google-sheets/get-order-details` requires admin session.
- [x] **Store Stripe charges trust the browser.** Card checkout sends cart lines and coupon codes. The server prices the cart from the Store and Coupons sheets, then creates the PaymentIntent. PRD: `prd-store-stripe-charge.md`.
  - Residual: donations still post a chosen amount. Card order and inventory writes are the next item.
- [ ] **Card checkout writes the order and reduces inventory from the browser.** After Stripe succeeds, the client calls public `add-report` and `update-inventory`. The server does not confirm the PaymentIntent first, so a direct client can skip the charge and still land an order and drain stock. — ~1.5–2h
  - Move those writes onto the server. Confirm the PaymentIntent succeeded and matches the sheet-priced cart, then write the order and reduce inventory. Close the public checkout write routes. Admin cancel can still restore stock behind the session. Can share a PRD with the e-transfer item below.
- [ ] **E-transfer checkout writes the order and reduces inventory immediately.** Payment is assumed later, so a fake checkout can drain stock and land a row in the sheet. — ~1h
  - Later PRD. Admin login does not close this.
- [ ] **Bookings and event signups have the same gap.** `/book` puts a hold on the calendar with no payment check. Event registration accepts a client-supplied “amount paid.” — ~2h for both
  - Later PRD.
- [ ] **Secrets in the wrong places.** Old Google OAuth credentials may remain in git history. Airbnb iCal URLs are still `REACT_APP_*` (public bundle). Test calendar/iCal routes (`/test-ical-dates`, `/test-multiple-ical`, `/test-calendar`, `/get-ical-dates`, etc.) remain on the API. — ~1h code + dashboard rotation
  - Admin password belongs only in backend env today; finish iCal proxy and strip test routes under this item.
- [ ] **No other clients call the API.** Auth assumes the Maple Grove frontend is the only browser caller.

## Store / checkout

- [x] **Cart and coupons die on refresh.** Cart lines and applied coupons persist in `localStorage`. Cart edits recheck coupon conditions instead of wiping every code. Checkout reads applied coupons from shared store state, including after refresh. PRD: `prd-cart-coupon-persistence.md`.
- [ ] **E-transfer still depends on Stripe loading.** Checkout waits for a card PaymentIntent, and submit bails if Stripe is not ready, even when the customer chose e-transfer. — ~45m
- [ ] **You can add more than is in stock.** Inventory is only checked when you hit checkout, not when adding or bumping quantity in the product modal. — ~30m
- [ ] **No shareable product pages, and empty search looks broken.** Products only open in a modal. Filtered-to-zero results just show a blank grid with no “no matches” message. — ~15m for empty state; ~1.5h if you also want product URLs
- [ ] **Thank-you is not tied to a real order.** `/thank-you` with no query params still looks like a confirmation. — ~20m

## Mobile / usability

- [ ] **“Mobile” is defined two different ways.** The app treats under 1000px as mobile; the header hamburger kicks in at 1100px. In that gap you get a mixed layout. — ~20m
- [ ] **A lot of controls are not real buttons.** Accordion headers, the hamburger, category chips, and the “in stock only” toggle are clickable `div`/`span`s, so they are awkward or unusable with a keyboard. Tooltips are hover-only, so phones never see them. — ~1–1.5h
- [ ] **A few mobile store details are off.** The category dropdown can stay open after you pick one. Desktop pickup popover omits date and time that mobile shows. Cart count is hidden on some tablet widths. Carousel dots are far below a usable tap size. — ~1h as a batch

## Elsewhere on the site

- [ ] **If the sheet fetch fails, the store silently falls back to bundled sample data.** `StoreSlice` keeps `BaseStoreData` when fetch fails (`status: failed`). Shoppers may not know inventory is wrong. — ~20m
- [ ] **Donate can get stuck on the global loader.** That route is not wrapped like the others, so a refresh on `/donate` may never clear the overlay. — ~10m
- [ ] **Header/footer assume events always come back as an array.** If that request fails, `events.length` can throw and take down nav. — ~10m

## Later PRD order

1. ~~Backend admin login~~ — **Mostly done.** Remaining from PRD: remove footer Admin link; confirm production `CORS_ORIGINS` / Vercel hostname. Owner deploy steps: [PRE_DEPLOY.md](./PRE_DEPLOY.md).
2. ~~Store Stripe charges trust the browser~~ — **Done.** PRD: `prd-store-stripe-charge.md`. Residual: donation amounts.
3. Card checkout order and inventory writes, with PaymentIntent confirmation. Can share a PRD with item 4.
4. E-transfer inventory and order writes
5. Bookings and event signups
6. Remaining secrets, iCal proxy, test routes
7. Store, mobile, and other non-auth items
