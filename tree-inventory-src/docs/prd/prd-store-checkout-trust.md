# PRD: Store checkout trust (card + e-transfer)

## Problem Statement

Store card checkout already charges the right amount: the server prices the cart when it creates the Stripe PaymentIntent (`prd-store-stripe-charge.md`).

After payment, though, the browser still writes the order and reduces inventory on public routes. A caller with curl can skip Stripe entirely and still append an order row and drain stock. That is the main “free stuff” attack for the store.

E-transfer checkout has the same public write paths. Legitimate shoppers should reserve stock immediately so the farm does not promise trees it no longer has. Fake e-transfer submits can still grief inventory; the farm accepts that operational risk when volume is low and admin reviews pending e-transfers.

Anyone can also call `update-inventory` directly with arbitrary line items, without going through checkout at all.

Admin cancel for pending e-transfers currently restores stock through the same public inventory route. Closing that route requires an admin-only restock path.

Calendar holds, booking payment trust, and event registration stay out of scope. This PRD still **retires the three generic public write routes** so attackers cannot reuse them for the store. Property bookings keep sheet logging through a **narrow booking-only** endpoint that never touches store inventory.

## Solution

Move store fulfillment (order report, pending e-transfer row, inventory change) behind server endpoints that price and validate the cart on the sheet before any write.

**Card:** After Stripe succeeds in the browser, the client calls one **complete store card checkout** endpoint with the `paymentIntentId` and checkout fields (name, email, phone, pickup, cart lines, coupon codes). The server retrieves the PaymentIntent, requires `status === succeeded`, re-prices the cart for the card total (tax + card fee), and requires the PI amount to match. It then writes Order-Reports and reduces inventory. No separate public `add-report` or `update-inventory` calls from the storefront.

**E-transfer:** One **submit store e-transfer** endpoint accepts cart lines, coupon codes, and checkout fields. The server re-prices for the e-transfer total (tax, no card fee), checks that requested quantities do not exceed current sheet inventory, writes Pending-E-Transfers and Order-Reports, and reduces inventory in the same request.

**Admin:** Cancel or deny pending e-transfer uses a new **admin restock inventory** route behind `requireAdmin`. Restock must put back the same title and size quantities checkout reduced (`title|size` keys, or title alone when the line has no size). Today’s cancel parser sends display strings such as `"Size - Title (qty)"`, which do not match those inventory keys, so sized trees may not return to stock. The new path should restore from the order’s real lines so cancel still works for the farm.

**Retire (hard):** Return 403 on public `POST /google-sheets/add-report`, `POST /google-sheets/update-inventory`, and `POST /google-sheets/add-pending-etransfer` once callers are migrated. No exceptions for booking or store.

**Booking sheet logging:** Replace `logBookingPayment` calls to the legacy routes with `POST /google-sheets/log-booking-payment` (name may match `server.js` conventions). The server:

- Requires `propertyId`, `startDate`, `endDate`, `name`, `email`, and `paymentMethod` (`credit`, `etransfer`, or `none`).
- Loads the property from Sheets and runs the same **server quote** as the quote endpoint (`calculateBookingQuote`).
- Builds the Order-Reports row on the server (description, total, `paidWith`) from that quote. **Does not trust** client `total`, `itemsPurchased`, or store cart shapes.
- If `paymentMethod === etransfer` and the quote requires payment, appends Pending-E-Transfers with the same server-built row.
- If `paymentMethod === none` or quote does not require payment, only Order-Reports when the product rules say to log (match current behavior for $0 / gift paths).
- **Never** calls store inventory helpers.

Booking card and e-transfer **payment** verification (Stripe before `/book`, calendar gating) remains a later effort. This endpoint only prevents reuse of generic report/pending/inventory APIs for store abuse.

**Stripe metadata:** When creating the store PaymentIntent, attach compact metadata the complete endpoint can use to reconcile cart lines and coupon codes with the charged amount (for example serialized items and codes within Stripe metadata limits, or a stable hash plus required replay of lines in the complete request with strict amount matching).

**E-transfer UX:** Checkout must not require a card PaymentIntent when the shopper chose e-transfer (AUDIT: e-transfer still depends on Stripe loading). Card flow unchanged.

## User Stories

1. As a shopper paying by card, I want my order and inventory update to happen only after my payment succeeded, so that the farm does not fulfill unpaid card orders.
2. As a shopper paying by card, I want checkout to feel the same after paying, so that I still get email, thank-you, and a cleared cart.
3. As a shopper paying by e-transfer, I want my reservation to hold real stock as soon as I submit, so that someone else cannot buy the last trees while I send Interac.
4. As a shopper paying by e-transfer, I want my pending order to appear for admin review, so that the farm can confirm or cancel as today.
5. As the farm admin, I want to confirm or remove pending e-transfers as today, so that operations do not change.
6. As the farm admin, I want canceling a pending e-transfer to put inventory back, so that denied orders free stock.
7. As the farm admin, I want strangers unable to call raw inventory or order-report APIs for the store, so that simple HTTP clients cannot get products without paying (card) or without at least going through server-priced checkout (e-transfer).
8. As a visitor with a script, I want store card fulfillment to fail without a succeeded PaymentIntent that matches sheet pricing, so that I cannot get free card orders.
9. As a visitor with a script, I want public inventory mutation for arbitrary SKUs to fail, so that I cannot drain the catalog outside checkout.
10. As a shopper paying by e-transfer, I want checkout to work when Stripe.js has not loaded a card intent, so that Interac-only checkout is not blocked.
11. As a later implementer, I want store pricing for card and e-transfer to reuse `priceStoreCart` / sheet helpers, so that we do not fork tax, coupon, or catalog rules.
12. As a renter, I want my booking payment logged after a successful booking flow, so that Order-Reports and pending e-transfers still work.
13. As a visitor with a script, I want generic `add-report`, `add-pending-etransfer`, and `update-inventory` to always fail, so that I cannot reach the store through those shared routes.
14. As a later implementer, I want `logBookingPayment` in `api.js` pointed at the booking log endpoint only, so that legacy URLs are not used from the frontend.

## Implementation Decisions

- Primary scope: **store checkout** (card complete, e-transfer submit, admin restock) plus **hard close** of the three legacy write routes.
- **Included minimal booking migration:** one booking log endpoint and `logBookingPayment` redirect. Not included: `/book` payment gating, booking card PI complete, event registration.
- **Immediate inventory reduce for e-transfer** stays. Server validates cart and stock before reducing. Admin confirm/deny workflow stays; confirm does not need a second inventory pass if stock was already reduced on submit.
- **Idempotency** is not required. Double-submitting the same succeeded PaymentIntent may duplicate rows; acceptable for this farm site.
- Reuse `priceStoreCart` for card totals. Add or extend server pricing for **e-transfer total** (subtotal, stacked coupons, 14% tax, no 3% card fee) in the same module as store checkout pricing.
- **Stock check** on e-transfer (and card complete): before reducing inventory, ensure each line’s quantity is available on the Store sheet; fail the request with a clear error if not.
- **PaymentIntent metadata:** Set at `create-store-payment-intent` time with enough to reconcile items and coupons on complete; if metadata is too large, complete request must still send `items` and `couponCodes` and server must match PI amount to a repriced cart.
- **Complete card checkout** request includes: `paymentIntentId`, customer fields, pickup location, `items`, `couponCodes`. Server order id may be server-generated or client-generated as today; prefer one consistent approach documented in code (client-generated 10-digit id is fine if unchanged).
- **Order row shape** stays compatible with existing Order-Reports and Pending-E-Transfers columns (`paidWith` Credit vs Debit, totals as formatted currency strings, items purchased text). The server writes totals and item text from sheet pricing. Client `total` and `itemsPurchased` are ignored.
- **Confirmation email** may stay client-triggered after successful complete/submit, or move server-side later; this PRD does not require moving email to the server. Card fulfillment should finish even if the confirmation email fails, so a paid order is still recorded.
- **Public route policy:** After migration, legacy `add-report`, `update-inventory`, and `add-pending-etransfer` always return **403**. Store uses new endpoints; admin restock uses session; bookings use `log-booking-payment` only.
- **Booking log** runs only after the UI has already completed `/book` successfully (current order of operations in `BookingCalendar.jsx`). This PRD does not change when `/book` runs.
- **Admin restock:** `requireAdmin` route increases inventory for a canceled pending order. Prefer restocking from `orderId` by reading Order-Reports and mapping stored item lines back to `title|size` keys. A `title|size` `itemsPurchased` map is also fine. Update `TransferTable` / `api.js` to use `adminFetch`.
- **Frontend:** `CheckoutForm.js` calls new APIs from `api.js`; remove direct `postFormData` / `updateInventory` / `postPendingEtransfer` from the store path. E-transfer branch skips creating or waiting on card PaymentIntent in `Checkout.js` / `CheckoutForm.js`.
- Sheet mutations stay in `GoogleSheetsAPI` helpers; routes orchestrate auth, pricing, Stripe, and calls to append/update.

### API contract (summary)

| Endpoint | Auth | Purpose |
|----------|------|---------|
| `POST /stripe/complete-store-card-checkout` | Public | PI succeeded + priced cart → order row + reduce inventory |
| `POST /google-sheets/submit-store-etransfer` | Public | Priced cart + stock check → pending row + order row + reduce inventory |
| `POST /google-sheets/admin/restock-inventory` | Admin session | Increase inventory by title/size (cancel pending e-transfer) |
| `POST /google-sheets/log-booking-payment` | Public | Server quote + booking row → Order-Reports (+ pending if e-transfer) |
| `POST /stripe/create-store-payment-intent` | Public | Unchanged role; add metadata for complete |
| `POST /google-sheets/add-report` | — | **403** after ship |
| `POST /google-sheets/update-inventory` | — | **403** after ship |
| `POST /google-sheets/add-pending-etransfer` | — | **403** after ship |

Exact paths may match existing naming in `server.js`; names above are descriptive.

## Testing Decisions

- Backend HTTP tests with stubbed Sheets and Stripe (same style as `storePayment.test.js` and `adminAuth.test.js`).
- Card complete: succeeded PI with matching amount writes order and reduces inventory; missing PI, wrong status, or amount mismatch returns 4xx and does not write.
- E-transfer submit: valid cart reduces inventory and appends pending + report; over-stock cart fails without sheet mutation.
- Legacy routes: anonymous POST to `add-report`, `update-inventory`, and `add-pending-etransfer` always returns 403.
- Booking log: valid property + dates appends report; request with store-style payload or unknown property fails without writing.
- Extend `adminAuth.test.js` (or sibling) expectations if tests assumed public inventory writes.
- Admin restock: requires session; anonymous rejected.
- Short manual pass: card checkout (Stripe test mode if available), e-transfer submit without Stripe ready, admin cancel restores stock for sized items.

## Out of Scope

- Booking calendar holds without payment; verifying booking card PaymentIntent before log or `/book`.
- Event registration `amountPaid` trust; event PaymentIntent reconciliation.
- Donation pricing or receipts.
- Rate limits, CAPTCHA, shopper accounts, Stripe webhooks as fulfillment source of truth.
- Idempotency keys and duplicate-PI replay protection.
- Deferring e-transfer inventory until admin confirm.
- Thank-you page trust, add-to-cart stock checks, product URLs, mobile audit items.
- Industry-grade fraud prevention beyond “no public write shortcuts for the store.”

## Further Notes

### Residual risk after this PRD

- **E-transfer griefing:** Anyone can still POST a server-priced e-transfer cart and tie up stock until admin cancels. Accepted: low volume and admin review.
- **Bookings:** Generic sheet/inventory APIs closed. `/book` without payment and booking amounts not tied to Stripe on log still possible until a booking PRD.
- **Events:** `events/register` unchanged.
- **CORS** does not stop non-browser HTTP clients; closing dangerous routes is the control.
- **Sheet price at submit time** may differ from what the shopper saw seconds earlier; same as today for PaymentIntent creation.

### Owner decisions (this PRD)

- Store checkout plus hard 403 on legacy writes; minimal booking log endpoint only.
- Keep immediate inventory reduce for e-transfer with server validation.
- Skip idempotency work.
- Keep the change small: close the public write shortcuts, keep checkout and admin working for the farm.
- One PRD; no separate Phase B doc required.

### AUDIT items this PRD should close

- Card checkout writes the order and reduces inventory from the browser.
- E-transfer checkout writes the order and reduces inventory immediately (mitigated: server-priced submit, no raw inventory API; residual griefing noted).
- E-transfer still depends on Stripe loading (fixed in same checkout touchpoints).

### Link from prior PRDs

- Builds on `prd-store-stripe-charge.md` (server-priced card charge).
- Builds on `prd-backend-admin-login.md` (admin session for restock).