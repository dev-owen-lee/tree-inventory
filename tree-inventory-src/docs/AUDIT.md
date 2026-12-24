# Site scan — issues to triage

Estimates assume AI-assisted implementation plus a local check. Not owner wait time, deploy access, or Stripe/Google dashboard clicking unless noted.

PRDs live under `prd/` as `prd-<feature>.md`.

**Last aligned with code:** admin session auth, CORS allowlist, coupon filtering/lookup, gated admin routes, server-priced store card PaymentIntents, and store checkout fulfillment (card complete, e-transfer submit, closed public writes) are in `backend/server.js`.

## Security

- [x] **Backend admin login.** Shared admin account, server-checked password, HttpOnly session cookie, `requireAdmin` on admin reads/writes, login rate limit. PRD: `prd-backend-admin-login.md`.
  - Residual: direct HTTP clients bypass CORS; booking and event payment trust remain open until later PRDs.
- [~] **Admin page and UI exposure.** Login goes through `POST /admin/login`; pending orders and event PII load only when `GET /admin/session` reports signed in; credentials are **not** in the frontend bundle.
  - **Still open:** Footer links to `/admin` (`Footer.js`). PRD called for removing that link.
- [x] **CORS allowlist.** Production origins configured in `server.js` with `credentials: true`.
  - Confirm deploy hostnames stay in the list when Vercel preview/production URLs change.
- [x] **Public coupon exposure.** `valid-coupons` filters to advertised; cart apply uses `lookup-coupon` on the server.
- [x] **Order details gated.** `POST /google-sheets/get-order-details` requires admin session.
- [x] **Store Stripe charges trust the browser.** Card checkout sends cart lines and coupon codes. The server prices the cart from the Store and Coupons sheets, then creates the PaymentIntent. PRD: `prd-store-stripe-charge.md`.
  - Residual: donations still post a chosen amount.
- [x] **Card checkout writes the order and reduces inventory from the browser.** After Stripe succeeds, the client calls `complete-store-card-checkout`. The server confirms the PaymentIntent, prices the cart, writes the order, and reduces inventory. Public `add-report` and `update-inventory` return 403. PRD: `prd-store-checkout-trust.md`.
- [x] **E-transfer checkout writes the order and reduces inventory immediately.** Submit is server-priced with a stock check. Residual: a fake e-transfer can still hold stock until admin cancels. Public inventory writes are closed.
- [ ] **Bookings and event signups have the same gap.** `/book` puts a hold on the calendar with no payment check. Event registration accepts a client-supplied “amount paid.” — ~2h for both
  - Later PRD.
- [ ] **Secrets in the wrong places.** Old Google OAuth credentials may remain in git history. Airbnb iCal URLs are still `REACT_APP_*` (public bundle). Test calendar/iCal routes (`/test-ical-dates`, `/test-multiple-ical`, `/test-calendar`, `/get-ical-dates`, etc.) remain on the API. — ~1h code + dashboard rotation
  - Admin password belongs only in backend env today; finish iCal proxy and strip test routes under this item.
- [ ] **No other clients call the API.** Auth assumes the Maple Grove frontend is the only browser caller.

## Store / checkout

- [x] **Cart and coupons die on refresh.** Cart lines and applied coupons persist in `localStorage`. Cart edits recheck coupon conditions instead of wiping every code. Checkout reads applied coupons from shared store state, including after refresh. PRD: `prd-cart-coupon-persistence.md`.
- [x] **E-transfer still depends on Stripe loading.** E-transfer checkout no longer waits for a card PaymentIntent or Stripe.js.
- [ ] **You can add more than is in stock.** Inventory is only checked when you hit checkout, not when adding or bumping quantity in the product modal. — ~30m
- [ ] **No shareable product pages.** Products only open in a modal. — ~1.5h
  - Empty search/filter now shows a no-matches message. Product URLs stay later.
- [ ] **Thank-you is not tied to a real order.** `/thank-you` with no query params still looks like a confirmation. — ~20m

## Mobile / usability

- [ ] **“Mobile” is defined two different ways.** The app treats under 1000px as mobile; the header hamburger kicks in at 1100px. In that gap you get a mixed layout. — ~20m
  - Store layout now uses the 1100px header cut. Other pages may keep their current cuts.
- [ ] **A lot of controls are not real buttons.** Accordion headers, the hamburger, and some non-store controls are still clickable `div`/`span`s, so they are awkward or unusable with a keyboard. Some tooltips outside product details are still hover-only. — ~1h
  - Store category chips, the mobile category select, in-stock, Store details, and the header cart are real buttons, selects, or links. Product-detail facts show helper text on phone.
- [ ] **A few mobile leftovers.** Carousel dots are far below a usable tap size. — ~20m
  - Category chips on desktop, a category select on phone, pickup date/time, and header cart count shipped with `prd-storefront-layout.md`.

## Elsewhere on the site

- [x] **If the sheet fetch fails, the store silently falls back to bundled sample data.** Redux starts from `emptyStoreData`; failed fetch clears catalog and sets `storeDataStatus: failed`. Store/cart/checkout show `StoreDataUnavailable` with retry.
- [ ] **Donate can get stuck on the global loader.** That route is not wrapped like the others, so a refresh on `/donate` may never clear the overlay. — ~10m
- [ ] **Header/footer assume events always come back as an array.** If that request fails, `events.length` can throw and take down nav. — ~10m

## Later PRD order

1. ~~Backend admin login~~ — **Mostly done.** Remaining from PRD: remove footer Admin link; confirm production `CORS_ORIGINS` / Vercel hostname. Owner deploy steps: [PRE_DEPLOY.md](./PRE_DEPLOY.md).
2. ~~Store Stripe charges trust the browser~~ — **Done.** PRD: `prd-store-stripe-charge.md`. Residual: donation amounts.
3. ~~Store checkout trust (card complete, e-transfer submit, admin restock)~~ — **Done.** PRD: `prd-store-checkout-trust.md`. Residual: e-transfer stock griefing until admin cancel.
4. (Merged into item 3.)
5. Bookings and event signups
6. Remaining secrets, iCal proxy, test routes
7. ~~Storefront layout~~ — **Done.** PRD: `prd-storefront-layout.md`. Catalog-first store, page scroll, header cart, separate cart/checkout. Sales, guarantee, pickup locations, and spring pickup stay available.
8. Remaining store, mobile, and other non-auth items
