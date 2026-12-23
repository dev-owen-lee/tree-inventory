# PRD: Cart and coupon persistence

## Problem Statement

A shopper who adds trees or other store items to the cart expects that cart to still be there after a refresh, a trip to another page, or a return visit in the same browser.

Today the cart lives only in memory. Reloading the store, the cart page, or checkout empties it. The cart count on the store page goes back to zero. The shopper has to find every item again.

Coupons fail in two more ways. Applying a code works on the cart page, but any later cart change, including a quantity bump, wipes every applied coupon. Checkout also only sees coupons if the shopper arrived from the cart with navigation state. Refreshing checkout, or opening checkout without that state, drops the discount even when the cart itself is still on screen.

The shopper then sees a higher total than the cart just showed, or has to type the code again. A completed order should still clear the cart. A refresh in the middle of shopping should not.

## Solution

The cart and the coupons the shopper applied are saved in the browser and restored when the site loads again. The store cart count, the cart page, and checkout all read that same saved cart and those same saved coupons.

Changing quantity, removing an item, or adding another item no longer wipes coupons by default. Each applied coupon is checked again against the current cart. A coupon stays if its conditions still hold. A coupon drops if the cart no longer qualifies. The shopper can still remove a coupon by hand.

Checkout uses the saved coupons, including after a refresh on the checkout page. The shopper does not need to come from the cart with special navigation state.

After a successful order, the cart and applied coupons are cleared, including the saved copy. A later refresh stays empty until the shopper adds items again.

This is a shopper-experience fix. It does not change how prices, tax, or card charges are trusted.

## User Stories

1. As a shopper, I want items I added to stay in the cart after I refresh the page, so that I do not have to rebuild the order.
2. As a shopper, I want the store cart count to match the restored cart after a refresh, so that I can see I still have items waiting.
3. As a shopper, I want to leave the store, come back in the same browser, and still see my cart, so that browsing other pages does not lose the order.
4. As a shopper, I want quantities and sizes I chose to survive a refresh, so that the restored cart matches what I picked.
5. As a shopper, I want two sizes of the same variety to stay as separate cart lines after a refresh, so that mixed sizes are not collapsed.
6. As a shopper, I want an empty cart to stay empty after a refresh, so that a first visit still starts clean.
7. As a shopper, I want to apply a valid coupon on the cart page, so that the order summary shows the savings before checkout.
8. As a shopper, I want an applied coupon to stay applied after I refresh the cart page, so that I do not have to type the code again.
9. As a shopper, I want several applied coupons to stay applied after a refresh, so that stacked savings are not lost.
10. As a shopper, I want advertised coupons and a private code I was given to keep applying the same way, so that coupon lookup still works.
11. As a shopper, I want an unknown code to keep failing, so that a made-up code does not change the total.
12. As a shopper, I want a coupon whose cart conditions are not met to keep failing, so that savings still depend on what I am buying.
13. As a shopper, I want the same coupon to be refused if I try to apply it twice, so that one code cannot be stacked with itself.
14. As a shopper, I want to remove an applied coupon, so that I can drop a discount I no longer want.
15. As a shopper, I want a removed coupon to stay gone after a refresh, so that the cart does not bring back a discount I cleared.
16. As a shopper, I want changing quantity to keep a coupon that still matches the cart, so that bumping an item does not punish a valid code.
17. As a shopper, I want adding another item to keep a coupon that still matches the cart, so that continuing to shop does not wipe savings.
18. As a shopper, I want removing an item to drop a coupon only when the cart no longer meets that coupon’s conditions, so that savings follow the real cart.
19. As a shopper, I want a coupon that no longer matches the cart to disappear from the summary, so that the total does not keep a discount I no longer qualify for.
20. As a shopper, I want other still-valid coupons to remain when one coupon drops, so that one failed code does not clear every discount.
21. As a shopper, I want cart totals, coupon savings, and 14% tax to stay consistent after a refresh, so that the cart page still matches what I expect to pay.
22. As a shopper, I want Proceed to Checkout to carry the same cart and coupons I just reviewed, so that checkout does not change the deal.
23. As a shopper, I want checkout to show the applied coupons and the discounted total, so that I can confirm the savings before I pay.
24. As a shopper, I want to refresh the checkout page and still see the same cart and coupons, so that a reload does not raise the total.
25. As a shopper, I want to open checkout with a restored non-empty cart even if I did not just click through from the cart, so that a saved order can still be paid.
26. As a shopper, I want checkout with an empty cart to send me back to the cart, so that I cannot pay for nothing.
27. As a shopper, I want Return to Cart from checkout to show the same items and coupons, so that editing the order does not lose the discount.
28. As a shopper paying by card, I want the checkout total to include the saved coupons after a refresh, so that the card amount matches the discounted order.
29. As a shopper paying by e-transfer, I want the e-transfer total to include the saved coupons after a refresh, so that I send the discounted amount.
30. As a shopper, I want a successful card or e-transfer order to clear the cart, so that the next visit does not reuse a paid order.
31. As a shopper, I want a successful order to clear applied coupons, so that the next cart does not inherit the last discount.
32. As a shopper, I want a refresh after a completed order to keep the cart empty, so that the saved copy is cleared too.
33. As a shopper, I want a failed or abandoned checkout to keep the cart and coupons, so that I can try again without starting over.
34. As a shopper, I want a restored cart to keep the item names, images, sizes, and prices that were in the cart, so that the cart page still looks like the order I built.
35. As a shopper, I want checkout to keep checking inventory against the current catalog before I pay, so that a restored cart still cannot proceed with items that are no longer in stock.
36. As a shopper, I want a restored coupon that is no longer a real code to drop, so that a deleted or unknown code does not keep reducing the total.
37. As a shopper, I want a restored coupon whose conditions no longer match the restored cart to drop, so that saved savings still follow the cart rules.
38. As a shopper, I want a network failure while rechecking a saved coupon to avoid silently inventing a new discount, so that restore stays conservative.
39. As a shopper, I want a corrupt or unreadable saved cart to start empty rather than crash the store, so that a bad browser value cannot take down shopping.
40. As a shopper using two tabs, I want the cart to stay usable, so that shopping in one window does not break the store.
41. As a shopper, I want adding from the product card, the desktop product modal, and the mobile product modal to keep working, so that every add-to-cart path still fills the same cart.
42. As a shopper, I want the empty-cart message to show when there is nothing saved, so that the cart page still explains a blank order.
43. As the farm admin, I want this change to stay on the shopper’s browser, so that carts are not written to the sheet or the API.
44. As the farm admin, I want advertised coupon listing and private coupon lookup to stay as they are, so that this work does not reopen coupon exposure.
45. As a later implementer, I want checkout to read applied coupon codes from the same saved cart state the cart page uses, so that server-side card pricing can send those codes without a second coupon path.
46. As a later implementer, I want this work to leave price trust, inventory writes, and e-transfer Stripe loading as they are, so that those audit items can be fixed in their own PRDs.

## Implementation Decisions

- Cart contents, cart item count, and applied coupons are the shopper state that must survive a refresh. Checkout contact fields, pickup choice, and payment-method toggle are not saved.
- Persistence uses browser `localStorage`, as the audit item already names. The saved cart is local to that browser. There is no shopper account and no server-side cart.
- The store’s shared cart state is the source of truth. The cart page, store cart count, and checkout all read that shared state. Applied coupons are no longer kept only in cart-page local state, and checkout no longer depends on navigation state for coupons.
- On load, restore the saved cart and applied coupons into that shared state before the shopper uses the cart or checkout. If nothing is saved, start empty.
- After every cart or coupon change, write the current cart and applied coupons back to `localStorage`. Clearing the cart after a successful order also clears the saved copy and the applied coupons.
- Cart lines keep the current shape: title, size, quantity, price, image, form, and line key. Restore those lines as saved. This PRD does not reprice lines from the sheet on restore.
- Adding the same title and size still increments the existing line. Different sizes of the same title stay separate lines.
- Coupon apply still looks up the typed code on the server, maps the sheet fields, and checks cart conditions with the current title-matching rule: match product titles, ignore size, and consume matching titles as conditions are checked. Multiple different valid coupons still stack. The same code still cannot be applied twice.
- Cart changes no longer clear applied coupons as a blanket rule. After a cart change, recheck each applied coupon against the new cart. Keep coupons whose conditions still hold. Drop coupons whose conditions fail.
- On restore, recheck saved coupons. Look up each saved code again. Drop a code that is not found. Drop a code whose conditions fail against the restored cart. If lookup cannot complete because the network or API fails, drop the saved coupons rather than keep an unchecked discount. The cart items themselves still restore.
- Checkout totals, including the card fee when paying by card, use the shared applied coupons. Recreating the card PaymentIntent still follows the current checkout behavior when the cart or coupons change.
- Empty-cart checkout still redirects back to the cart. A restored non-empty cart can open checkout.
- Inventory is still checked when the shopper proceeds from the cart to checkout. This PRD does not add stock checks when adding or changing quantity.
- Saved data is untrusted browser input. Restore only a well-formed cart and coupon list. Ignore or discard values that cannot be read as that shape.
- Two tabs share one `localStorage` cart. This PRD does not add live cross-tab sync. The last write wins. A refresh in a tab loads the latest saved cart.
- No new API routes. Coupon lookup and advertised coupon listing stay on the current public coupon endpoints.
- Modules to change: shared store cart state, cart page coupon handling, checkout coupon source, and the successful-order cart clear. Add a small persist-and-restore helper if that keeps the store state readable.
- When this ships, update the living context note so store state describes the persisted cart and coupons.

## Testing Decisions

- The owner will test this by hand. No dedicated automated test is required for this PRD.
- A good check is shopper-visible behavior: cart lines, cart count, applied coupons, totals, and whether checkout still has the discount. It does not need to inspect storage keys or internal state names.
- Highest seam: the shopper store flow in the browser. Add items from the store, apply a coupon, refresh, edit the cart, go to checkout, refresh checkout, and complete or abandon an order.
- Cover at that seam:
  - Add items, refresh the store and the cart page: lines, quantities, sizes, and cart count remain.
  - Apply one coupon and stacked coupons, refresh the cart: savings remain and tax still follows the discounted subtotal.
  - Change quantity or add an item while a coupon still qualifies: the coupon stays.
  - Remove the item a coupon needs: that coupon drops, and any other still-valid coupon stays.
  - Remove a coupon by hand, refresh: it stays gone.
  - Proceed to checkout: coupons and discounted totals match the cart.
  - Refresh checkout: cart and coupons remain for both card and e-transfer totals.
  - Open checkout with a restored cart: coupons still apply without relying on a just-clicked cart visit.
  - Empty cart on checkout: return to the cart.
  - Complete an order: cart and coupons clear, and a refresh stays empty.
  - Abandon checkout: cart and coupons remain.
  - Unknown code, unmet conditions, and applying the same code twice: same messages and no extra discount as today.
- Smoke-check add-to-cart from the product card and from the product modal, so every add path still writes the same cart.
- Existing backend coupon tests stay as they are. This work does not change coupon HTTP behavior.

## Out of Scope

- Server recomputes of Stripe amounts, coupons, tax, and totals. Target PRD: store Stripe charges trust the browser.
- Repricing a restored cart from the current sheet, price locks, or handling a catalog price change while the cart is saved.
- Stock checks when adding to cart or changing quantity. Checkout inventory check stays as it is.
- E-transfer checkout waiting on Stripe, e-transfer inventory writes, thank-you page trust, product URLs, and empty search.
- Saving checkout name, email, phone, pickup location, or payment method across refresh.
- Shopper accounts, server-side carts, or syncing a cart across devices or browsers.
- Live cart sync between open tabs.
- Changing coupon stacking, title matching, advertised versus private visibility, tax rate, or card fee.
- Booking, events, donations, and admin cart behavior.
- A new frontend or backend automated test suite for this item.

## Further Notes

### Residual risk after this PRD

The shopper can refresh without losing the cart or a still-valid coupon. Checkout still trusts the browser for prices and coupon savings until the Stripe charge PRD. A restored cart can hold a stale line price until that later work. Inventory can still be exceeded until the add-to-cart stock check. A saved cart is visible to anyone using that browser profile.

### Testing seam to confirm

The owner will run the shopper store flow in the browser. No dedicated automated test is required.
