# Documentation index

Use this folder for durable product and engineering context. Agents should read here before large features or security changes (see repo [AGENTS.md](../../AGENTS.md)).

## Start here

- **[CONTEXT.md](./CONTEXT.md)** — Domain vocabulary, major components, and trust boundaries.
- **[AUDIT.md](./AUDIT.md)** — Open issues and triage notes; links to PRDs that close gaps.
- **[PRE_DEPLOY.md](./PRE_DEPLOY.md)** — Living owner checklist to finish once, right before the next production deploy.

## PRDs (`prd/`)

Product requirements for scoped delivery. Naming: `prd-<short-kebab-name>.md`.

- [prd-backend-admin-login.md](./prd/prd-backend-admin-login.md) — Server session auth, CORS, coupon exposure, admin UI seam. **Status:** implemented in code; see [AUDIT.md](./AUDIT.md) for the footer Admin link and deploy checklist leftovers.
- [prd-store-stripe-charge.md](./prd/prd-store-stripe-charge.md) — Server prices store card checkout from the sheet. Client dollar amounts no longer set the Stripe charge. **Status:** implemented in code.
- [prd-cart-coupon-persistence.md](./prd/prd-cart-coupon-persistence.md) — Cart and applied coupons survive refresh; checkout reads the same saved coupons. **Status:** implemented in code.
- [prd-store-checkout-trust.md](./prd/prd-store-checkout-trust.md) — Server completes store card checkout after Stripe; server-priced e-transfer submit; 403 legacy write routes; booking-only log endpoint. **Status:** implemented in code.
- [prd-storefront-layout.md](./prd/prd-storefront-layout.md) — Catalog-first store, page scroll, header cart, separate cart/checkout pages; sales, guarantee, and pickup details stay available. **Status:** implemented in code.

Add new PRDs under `prd/`, then reference them from `AUDIT.md` when they address a checklist item.

## Feature and integration guides

- [BOOKING_PROPERTIES_SPEC.md](./BOOKING_PROPERTIES_SPEC.md) — Booking/rental property model and behavior.
- [CALENDAR_SETUP_GUIDE.md](./CALENDAR_SETUP_GUIDE.md) — Calendar and iCal integration setup.
- [EVENTS_FEATURE_PLAN.md](./EVENTS_FEATURE_PLAN.md) — Events feature planning notes.
- [PAYMENT_VALIDATION_SUMMARY.md](./PAYMENT_VALIDATION_SUMMARY.md) — Payment validation direction and gaps.

## Maintenance

- Keep **CONTEXT.md** aligned with how the code actually works after architectural changes.
- Keep **AUDIT.md** honest: check off or rewrite items when shipped; add new findings with a short estimate and decision.
- Prefer PRDs for multi-story security or payment work instead of growing AUDIT entries indefinitely.