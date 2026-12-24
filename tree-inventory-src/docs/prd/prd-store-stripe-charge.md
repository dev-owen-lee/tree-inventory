# PRD: Store Stripe charges trust the browser

## Problem Statement

A shopper who pays for store items by card should be charged the real catalog price, with the coupons they applied, Nova Scotia tax, and the card fee.

Today the checkout page adds those numbers in the browser and tells the API how many cents to charge. The API creates a Stripe PaymentIntent for that number. The same page also rechecks its own math before submit. That only helps an honest browser.

Anyone who can call the API can ask Stripe to charge a few cents for a full cart, pay that amount, and still finish checkout. The farm then sees a paid card order that does not match the sheet prices.

Donations are different: the donor chooses the amount. Store checkout should not work the same way.

## Solution

Card checkout for the store asks the server to price the cart. The browser sends which items, sizes, and quantities are in the cart, plus the coupon codes the shopper applied. It does not send a dollar amount for the store charge.

The server reads current prices from the Store sheet, looks up each coupon, checks that the cart still meets the coupon conditions, stacks every valid coupon, then applies the same 14% tax and 3% card fee the checkout page already uses. Stripe is charged that server total.

The shopper still sees a normal checkout. The card form still uses a Stripe client secret. Thank-you, confirmation email, order report, and inventory update stay on the current client flow.

Donations keep a donor-chosen amount. This work does not add extra payment confirmation, price locking, or a new rounding policy.

## User Stories

1. As a shopper, I want my card charge to match the store prices on the sheet, so that I pay the farm’s listed amount.
2. As a shopper, I want the size I picked to use that size’s price, so that a larger tree is not charged at the small-tree price.
3. As a shopper, I want quantity to multiply the sheet price, so that three of an item cost three times one item.
4. As a shopper, I want 14% tax applied after coupons, so that the card total matches the tax line I already see at checkout.
5. As a shopper, I want the 3% card fee applied on the after-tax amount, so that card checkout still includes the fee the site already charges.
6. As a shopper, I want an applied coupon to reduce the amount Stripe charges, so that a real code still saves money on a card order.
7. As a shopper, I want several valid coupons to stack, so that checkout keeps the current multi-coupon behavior.
8. As a shopper, I want a coupon that no longer matches my cart to be refused, so that I am not charged a discount I no longer qualify for.
9. As a shopper, I want an unknown coupon code to be refused, so that a made-up code cannot change the charge.
10. As a shopper, I want checkout to fail clearly if an item is no longer on the sheet, so that I am not charged a guessed price.
11. As a shopper, I want an empty cart to be unable to start a card payment, so that checkout cannot open a zero or nonsense charge.
12. As a shopper, I want the card form to keep working after this change, so that I can still pay with the same Stripe checkout.
13. As a shopper, I want e-transfer checkout to keep working without this card-pricing change, so that Interac orders are not blocked.
14. As a shopper, I want advertised coupons and a private code I was given to keep applying in the cart, so that shopping still feels the same.
15. As a donor, I want to keep choosing my donation amount, so that giving money stays a free choice.
16. As a donor, I want donation checkout to keep working, so that store pricing changes do not break the donate page.
17. As the farm admin, I want Stripe card charges for store orders to follow sheet prices, so that a tampered browser cannot underpay a catalog order.
18. As the farm admin, I want a request that sends its own store dollar amount to be ignored or rejected, so that the old client-trusted charge path is closed.
19. As the farm admin, I want coupon savings on a card charge to come from the Coupons sheet, so that the browser cannot invent a larger discount.
20. As the farm admin, I want current sheet prices used at charge time, so that the amount follows the catalog without a separate price-lock system.
21. As the farm admin, I want this change to stay small, so that we get a safer charge without a full payment rewrite.
22. As the farm admin, I want booking card payments and event card payments to keep working as they do today, so that this store fix does not disturb those flows.
23. As a later implementer, I want store card pricing to reuse coupon lookup against the Coupons sheet, so that we do not invent a second coupon source.
24. As a later implementer, I want public order-report and inventory writes left as they are, so that e-transfer and inventory trust can be fixed in the next PRD.
25. As a visitor, I want to be unable to set the store PaymentIntent amount by posting a cent value, so that calling the API directly cannot pick the charge.
26. As a visitor, I want donation PaymentIntents to remain possible with a chosen amount, so that the donate page can still create a payment.
27. As a shopper, I want a cart with mixed sizes of the same variety to price each line on its own, so that two sizes are not collapsed into one price.
28. As a shopper, I want coupon conditions to keep matching product titles the way the cart already does, so that codes that work in the cart still work at card checkout.
29. As the farm admin, I want a failed store price check to create no PaymentIntent, so that Stripe is not opened for a cart the server cannot price.
30. As a shopper paying by card, I want the PaymentIntent to be created from my current cart and coupons when I reach checkout, so that the charge matches what I am buying.

## Implementation Decisions

- This is a small safety fix for a farm store. The goal is that the server sets the store card charge from the sheet. It is not a full payments platform.
- Store card checkout and donations stop sharing one “charge whatever amount the client sent” path for store orders. Store checkout gets a PaymentIntent created from a server-priced cart. Donations keep posting a donor-chosen amount.
- The store PaymentIntent request carries cart lines and coupon codes only. Each line identifies the product by title and size, plus quantity. A client dollar amount is not used to create the store charge.
- The server loads the Store sheet and finds each line by title and size. Missing items, missing sizes, or non-positive quantities fail the request and create no PaymentIntent.
- The server loads coupons from the Coupons sheet, using the same lookup-by-code idea the cart already uses. Each submitted code must exist. Coupon conditions keep the current cart rule: match product titles, ignore size, and consume matching titles as conditions are checked. A code whose conditions fail is rejected.
- Multiple valid coupons stack. Savings are the sum of each coupon’s fixed dollars-saved value from the sheet. The browser’s previously computed savings number is not trusted.
- Price math stays the current checkout formula: subtotal from sheet prices, minus stacked coupon savings, then 14% tax on that amount, then a 3% card fee on subtotal after coupons plus tax. The Stripe amount is that card total in CAD cents.
- No price mutex, cart lock, or snapshot is added. The charge uses the sheet prices at the moment the PaymentIntent is created.
- No new rounding policy is added. Use the same simple tax and fee math checkout already uses, then convert the card total to cents for Stripe.
- On success the API returns a Stripe client secret, as today. Returning the server total is allowed if checkout needs it to stay aligned with the charge. The card form still confirms payment in the browser.
- Checkout still creates the PaymentIntent when the shopper is on the checkout page with a non-empty cart, and still recreates it when the cart or applied coupons change.
- After Stripe reports success, the current client flow continues: confirmation email, order report, inventory update, thank-you. This PRD does not add a server check that the PaymentIntent succeeded before those writes.
- E-transfer checkout does not create a store card charge and is otherwise unchanged here.
- Booking PaymentIntents and event PaymentIntents stay on their current routes.
- Donation PaymentIntent creation stays amount-based. No catalog pricing is added for donations.
- Public routes stay public. This work does not add shopper accounts or admin session checks on checkout.
- Sheet access stays in the existing Google Sheets helpers. Store pricing for the charge belongs on the server next to the other checkout and Stripe routes.
- API contract for the store card charge:
  - Request: cart lines (`title`, `size`, quantity) and a list of coupon codes.
  - Success: Stripe client secret for a PaymentIntent whose amount is the server card total.
  - Failure: no client secret when the cart cannot be priced or a coupon is invalid.
- API contract for donations: still accepts an amount and returns a client secret, as the donate page does today.

## Testing Decisions

- A good test checks external behavior: HTTP status, whether a client secret is returned, and the amount passed to Stripe. It does not assert helper internals or React state.
- Highest seam: the backend HTTP API. Stub the Store and Coupons sheets, stub Stripe PaymentIntent creation, POST cart lines and coupon codes, and assert the charge amount. This is the same HTTP test surface already used for admin auth and coupon lookup.
- Cover at that seam: single item, size-specific price, quantity, one coupon, stacked coupons, coupon conditions not met, unknown coupon, unknown item, empty cart, and a request that also sends a client dollar amount. The client amount must not set the store charge.
- Donation PaymentIntent creation should still succeed with a posted amount, so the donate page is not broken by the store change.
- Second seam: a short browser pass on store card checkout. Add an item, optionally apply a coupon, reach the card form, and confirm checkout still loads. This pass does not need to complete a live charge unless a Stripe test card is already part of the local check.
- Existing prior art is the backend HTTP tests that stub Sheets and call the Express app. Prefer extending that style over UI snapshot tests.
- E-transfer submit, booking payment, and event payment stay smoke-level only, to confirm they still run.

## Out of Scope

- Verifying PaymentIntent status or amount on the server after the card succeeds, before writing the order or reducing inventory.
- Moving order-report, pending e-transfer, or inventory writes off the public client.
- E-transfer checkout writing the order and reducing inventory before payment is confirmed.
- Booking holds and event registration amount-paid trust.
- Donation min/max enforcement, donation receipts, or treating donations as catalog purchases.
- Price locks, inventory reservations, or handling a sheet price change while the cart is open beyond “use the sheet at charge time.”
- A new money-rounding standard, tax-engine work, or changing the 14% and 3% rates.
- Changing coupon stacking, coupon title matching, or advertised versus private coupon visibility.
- Cart persistence, thank-you page trust, stock checks when adding to cart, and other non-payment audit items.
- Booking and event Stripe amount trust, except that those routes must keep working.
- Shopper login, webhooks as the source of truth for fulfillment, and Stripe dashboard setup.

## Further Notes

### Residual risk after this PRD

A store card PaymentIntent is priced on the server, so a modified browser cannot pick a cheaper Stripe amount for that charge. The browser can still skip payment and call the public order and inventory writes. E-transfer can still drain stock. Bookings and events still trust the client. Direct HTTP clients can still call public routes. That is accepted until the later checkout and booking PRDs.

Donations still trust a chosen amount, which is the intended donate flow.

### Owner decisions already made

- Keep the work relatively safe and small. Skip extra post-payment confirmation steps.
- Treat donations as a separate, still-simple amount path.
- Do not add price mutexes or a rounding project.
- Keep stacking multiple coupons.

### Testing seam to confirm

The intended test seam is the backend HTTP API for store PaymentIntent pricing, plus a short browser pass that card checkout still loads. Donation intent creation stays a simple amount request.
