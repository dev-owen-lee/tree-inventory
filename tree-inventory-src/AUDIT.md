# Site scan — issues to triage

Estimates assume AI-assisted implementation plus a local check. Not owner wait time, deploy access, or Stripe/Google dashboard clicking unless noted.

## Security

- [ ] **Backend has no login.** Anyone who finds the Heroku API can read and write the Google Sheet: orders, inventory, coupons, event registrations, and pending e-transfers. There is no rate limiting either. — ~2–3h for a shared-secret/API-key on mutating + admin-read routes
- [ ] **Admin page is a UI lock only.** Username/password live in the frontend bundle, `/admin` is linked in the footer, and the admin APIs work without that login. Pending orders and event PII are fetched even before sign-in. — ~1h once backend auth exists (move creds off `REACT_APP_`, hide the footer link)
- [ ] **CORS is wide open.** The production allowlist is commented out, so any website can call the API from a browser. — ~15m
- [ ] **Store Stripe charges trust the browser.** Checkout sends the dollar amount from the client. Prices, coupons, and totals are not recomputed on the server against the sheet. — ~2h
- [ ] **E-transfer checkout writes the order and reduces inventory immediately.** Payment is assumed later, so a fake checkout can drain stock and land a row in the sheet. — ~1h
- [ ] **Bookings and event signups have the same gap.** `/book` puts a hold on the calendar with no payment check. Event registration accepts a client-supplied “amount paid.” — ~2h for both
- [ ] **Secrets have leaked into places they should not.** Old Google OAuth credentials were committed (still in git history). Admin password and Airbnb iCal URLs are `REACT_APP_` vars, so they ship in the public JS. Test calendar/iCal endpoints are still exposed and will fetch whatever URL they are given. — ~1h code (proxy iCal, strip test routes); ~30m of you rotating keys in dashboards

## Store / checkout

- [ ] **Cart and coupons die on refresh.** Nothing is saved in `localStorage`, so a reload empties the cart. Coupons are also wiped whenever the cart changes, and checkout only sees them if you arrived from the cart with navigation state. — ~45m
- [ ] **E-transfer still depends on Stripe loading.** Checkout waits for a card PaymentIntent, and submit bails if Stripe is not ready, even when the customer chose e-transfer. — ~45m
- [ ] **You can add more than is in stock.** Inventory is only checked when you hit checkout, not when adding or bumping quantity in the product modal. — ~30m
- [ ] **No shareable product pages, and empty search looks broken.** Products only open in a modal. Filtered-to-zero results just show a blank grid with no “no matches” message. — ~15m for empty state; ~1.5h if you also want product URLs
- [ ] **Thank-you is not tied to a real order.** `/thank-you` with no query params still looks like a confirmation. — ~20m

## Mobile / usability

- [ ] **“Mobile” is defined two different ways.** The app treats under 1000px as mobile; the header hamburger kicks in at 1100px. In that gap you get a mixed layout. — ~20m
- [ ] **A lot of controls are not real buttons.** Accordion headers, the hamburger, category chips, and the “in stock only” toggle are clickable `div`/`span`s, so they are awkward or unusable with a keyboard. Tooltips are hover-only, so phones never see them. — ~1–1.5h
- [ ] **A few mobile store details are off.** The category dropdown can stay open after you pick one. Desktop pickup popover omits date and time that mobile shows. Cart count is hidden on some tablet widths. Carousel dots are far below a usable tap size. — ~1h as a batch

## Elsewhere on the site

- [ ] **If the sheet fetch fails, the store silently falls back to bundled sample data.** Shoppers would not know they are looking at stale/wrong inventory. — ~20m
- [ ] **Donate can get stuck on the global loader.** That route is not wrapped like the others, so a refresh on `/donate` may never clear the overlay. — ~10m
- [ ] **Header/footer assume events always come back as an array.** If that request fails, `events.length` can throw and take down nav. — ~10m
