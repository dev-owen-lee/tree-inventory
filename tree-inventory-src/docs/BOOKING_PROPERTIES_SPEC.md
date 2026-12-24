# Booking Properties — Feature Spec

Living document for the short-term rental booking and pricing system (Dome + Yurt). Use this to pick up future work without re-discovering context.

---

## Context

Maple Grove Permaculture offers **night-by-night stays** in the **Dome** and **Forest Yurt** on the Services page. Guests select dates on an embedded calendar, complete a booking modal, and optionally pay upfront before a Google Calendar hold is created.

Historically the business model was **gift economy**:

- Optional **cleaning/booking fee** paid upfront (often ~$40 for the Dome)
- **Pay-what-feels-right** after the stay (donation, gift, or work exchange)
- Copy and fee toggles lived on the **Admin** Google Sheet tab

The client now wants **per-property control** over pricing without code deploys:

- Different **cleaning fees** per property
- Option to switch a property to **fixed nightly pricing** (Airbnb-style: nights + cleaning + tax, paid in full upfront)
- Messaging (listing price line, modal copy) editable from Sheets

Google Sheets remains the **content and config layer** for the site (same pattern as Store, Events, Admin settings). The backend is Express; payments use Stripe + e-transfer with rows logged to existing Sheets tabs.

---

## Goals

| Goal                                                                | Status            |
| ------------------------------------------------------------------- | ----------------- |
| Per-property cleaning fee                                           | Done              |
| Per-property pricing model (`gift_economy` vs `fixed_nightly`)      | Done              |
| Per-property display copy (price line, modal header/body)           | Done              |
| Server-side quote + Stripe payment intent for bookings              | Done              |
| Global booking limits from Admin, optional per-property overrides   | Done              |
| Booking payment logging (reuse Pending-E-Transfers + Order-Reports) | Done              |
| Confirmation email variant for paid-in-full stays                   | Done              |
| Admin UI for pending booking e-transfers                            | Deferred          |
| Calendar hold only after payment (fixed nightly)                    | Deferred          |
| Bus / Cabin on Properties sheet                                     | Out of scope (v1) |

---

## Pricing models (one per property)

Each property row has a single `pricing_model`:

### `gift_economy` (legacy behaviour)

- Upfront charge = **`cleaning_fee`** only (0 = free booking, no payment UI)
- HST (14%) on cleaning fee only
- Post-stay donation messaging in confirmation email
- Client can set cleaning fee per property (replaces old `CHARGE_DOME_CLEANING_FEE` / `CHARGE_YURT_CLEANING_FEE` toggles)

### `fixed_nightly` (Airbnb-style)

- Upfront charge = **`cleaning_fee + nightly accommodation total`**
- Each booked night uses **`nightly_rate`** (Fri–Sat) unless **`weekday_nightly_rate`** is set, in which case Sun–Thu nights use that rate instead
- HST (14%) on **full upfront subtotal**
- Credit card: additional 3% on subtotal + HST
- Confirmation email uses **paid-in-full** template (includes amount paid)
- Enabled by flipping `pricing_model` on the Properties sheet — no deploy required

---

## Google Sheets

### `Properties` tab (new — primary config)

One row per bookable property (v1: **dome**, **yurt**).

| Column                 | Purpose                                                 |
| ---------------------- | ------------------------------------------------------- |
| `property_id`          | Stable id matching Services rental id (`dome`, `yurt`)  |
| `display_name`         | Human label (e.g. Dome, Yurt) — used in payment reports |
| `pricing_model`        | `gift_economy` or `fixed_nightly`                       |
| `cleaning_fee`         | Dollar amount; `0` = no upfront charge                  |
| `nightly_rate`           | Used when `fixed_nightly`; weekend rate (Fri–Sat), or all nights if `weekday_nightly_rate` is blank |
| `weekday_nightly_rate`   | Optional override for Sun–Thu nights when `fixed_nightly`; blank = use `nightly_rate` for every night |
| `display_price`        | Shown on Services listing                               |
| `payment_header`       | Modal payment notice heading                            |
| `payment_body`         | Modal payment notice body                               |
| `max_future_days`      | Optional override; blank = use Admin global             |
| `max_booking_duration` | Optional override; blank = use Admin global             |

**Fallback:** If the tab is missing or empty, the API builds config from legacy **Admin** keys (`CLEANING FEE`, `CHARGE_*`, `DOME/YURT_PAYMENT_*`).

### `Admin` tab (existing — global defaults)

- `MAX_FUTURE_DAYS`, `MAX_BOOKING_DURATION` (keyed rows preferred; first two value rows still supported for backwards compatibility)
- Legacy payment keys remain for fallback only once Properties is populated

### Payment logging (existing tabs, no schema change)

| Payment method    | On booking confirm                                |
| ----------------- | ------------------------------------------------- |
| E-transfer        | Row → **Pending-E-Transfers** + **Order-Reports** |
| Credit card       | Row → **Order-Reports** only                      |
| None ($0 upfront) | No sheet rows                                     |

Booking rows reuse store column shape. **Items Purchased** = e.g. `Dome — Jul 10 to Jul 12 (2 nights)`; **Pickup Location** = `N/A`.

E-transfer confirmation follows the **store pattern**: client reconciles in Pending-E-Transfers; Order-Reports already has the row from checkout.

---

## Architecture (high level)

```
Services.js
  └─ loads Properties + global bounds
  └─ RentalContainer → BookingCalendar → BookingModal

BookingModal
  └─ GET .../properties/:id/quote?startDate&endDate   (display breakdown)
  └─ POST .../properties/create-payment-intent        (Stripe, server-computed amount)
  └─ onConfirm → BookingCalendar → POST /book         (Google Calendar hold)

POST /book
  └─ Validates bounds from Admin + property overrides
  └─ Creates all-day calendar event(s)
```

**Authority:** Booking totals and Stripe amounts are computed in `backend/utility/bookingConfig.js` (`calculateBookingQuote`). The frontend displays the API quote; it does not send arbitrary amounts to Stripe for property bookings.

**Key files**

| Area               | Files                                               |
| ------------------ | --------------------------------------------------- |
| Spec / config      | `backend/utility/bookingConfig.js`                  |
| API routes         | `backend/server.js`                                 |
| Listing            | `src/pages/Services/Services.js`                    |
| Calendar + confirm | `src/pages/Services/components/BookingCalendar.jsx` |
| Payment UI         | `src/pages/Services/components/BookingModal.jsx`    |
| Client API         | `src/components/api/api.js`                         |
| Emails             | `src/components/api/getConfirmationMessage.js`      |

---

## Current state (as of initial implementation)

**Release 1 and Release 2 are implemented in code.** The system is ready for client-side configuration via the Properties sheet and local/production testing.

What works end-to-end:

- Fetch property config and bounds from the backend
- Gift-economy and fixed-nightly quote breakdowns in the booking modal
- E-transfer and credit card flows with sheet logging
- Per-model confirmation email copy
- Backend `/book` enforcement of the same limits as the calendar UI

What the **client must do** to go live with the new model:

1. Create the **Properties** tab and seed Dome + Yurt rows
2. Optionally migrate copy off Admin keys
3. Set one property to `fixed_nightly` with `nightly_rate` when ready (e.g. Yurt first, Dome stays gift economy)

What is **not** built:

- Admin page table for booking e-transfers (Sheets-only reconciliation)
- Deferred calendar timing (unpaid fixed-nightly bookings still create calendar holds immediately — same as gift economy e-transfer today)
- Email copy editable from Sheets (templates are hardcoded in `getConfirmationMessage.js`)
- `Order Type` column to distinguish store vs booking in reports

---

## Known quirks / tech debt

- **Services.js** rental content (descriptions, images, calendar IDs) is still hardcoded; only pricing/copy/bounds come from Sheets
- **Booking bounds bug** (mutating shared `MAX_FUTURE_DAYS = 100`) was fixed in Release 1
- Store checkout still uses client-sent amounts to `/stripe/create-payment-intent`; property bookings use the dedicated server endpoint
- iCal + Google Calendar availability merging is unchanged and property-specific URLs remain in `BookingCalendar.jsx`

---

## Testing (pointer)

With API + web client running locally:

1. Verify `GET /google-sheets/properties` and quote endpoint match modal totals
2. Test Dome gift economy: $0 fee, e-transfer, credit card
3. Flip Yurt to `fixed_nightly` in Sheets; test 2-night quote and paid-in-full email
4. Confirm rows appear in Pending-E-Transfers / Order-Reports as expected
5. Confirm `/book` rejects out-of-bounds dates (not just the calendar UI)

Use Stripe test mode locally. See prior session notes for a fuller checklist if needed.

---

## Future iteration ideas

Prioritized candidates for next sessions:

1. **Properties sheet seed script or doc** — exact row templates copied from current Admin values
2. **Admin UI** — pending booking e-transfers alongside store orders
3. **Payment-gated calendar holds** for `fixed_nightly` (hold dates only after payment or e-transfer confirm)
4. **Email copy from Sheets** — columns on Properties or a dedicated Email-Copy tab
5. **Bus / Cabin** — add rows + calendars when those rentals go bookable
6. **Order-Reports `Order Type`** — `store` vs `booking` if reporting gets noisy
7. **Seasonal pricing, min nights** — would extend `calculateBookingQuote` and Properties columns (weekday/weekend split is supported via `weekday_nightly_rate`)
8. **Webhook or Stripe metadata** — tie payment intent to booking record for stronger audit trail

---

## Decision log (reference)

Decisions from planning sessions — don't re-litigate unless requirements change:

- One pricing model per property (never hybrid)
- Properties tab for config; Admin for global bounds
- v1 scope: Dome + Yurt only
- HST: full subtotal for fixed nightly; cleaning only for gift economy
- Numeric `cleaning_fee` only (no CHARGE\_\* toggles)
- Both e-transfer (default) and credit card retained
- Server-side quote and payment intent
- Reuse Pending-E-Transfers (not a separate pending bookings tab)
- Two releases: config/cleaning first, fixed nightly second — **both shipped**

**Deferred:** calendar hold timing for unpaid fixed-nightly bookings.
