# PRD: Storefront layout

**Status:** implemented in code.

## Problem Statement

A shopper who opens the store expects to see plants they can buy. Today the first screen is a welcome block: farm copy, a photo, sales, a guarantee, and pickup notes. The catalog sits below that, inside a framed pane with its own scrollbar on desktop. On a phone the welcome block is even taller, and a sticky category-and-cart bar covers the first product cards.

Opening the cart makes this worse. Cart, checkout, and thank-you reuse the same welcome block. The page jumps to the top, so the shopper sees “Welcome to Our Store” again and reasonably thinks the site refreshed. The cart itself is farther down the page.

The shopper also has no cart in the site header. The only cart entry is a control inside the store layout, which is easy to miss while browsing and disappears from some tablet widths.

Coupons, the plant guarantee, pickup locations, and spring pickup details still matter. They should stay easy to find. They should not stand between the shopper and the catalog, and they should not reappear as a full welcome block on cart or checkout.

## Solution

The store becomes a catalog-first shop. `/store` opens on a short store header and the product grid. The page itself scrolls. Search, categories, sort, and in-stock stay in a sticky toolbar. A cart control with item count lives in the site header on public pages.

Cart, checkout, and thank-you are their own pages. Each starts with that page’s content. The welcome block does not wrap those steps.

Current sales, the guarantee, pickup locations, and spring pickup details stay available from the catalog, and from cart and checkout through a Store details control. Pickup locations show place, date, and time on desktop and mobile.

Product details stay in the existing modal. The grid and cards are restyled so plants, names, prices, and Add to Cart are easy to scan on desktop and phone. An empty search or filter shows a clear “no matches” message.

This is a shopper-facing layout change. Cart persistence, server pricing, and checkout fulfillment stay as they are.

## User Stories

1. As a shopper, I want the store page to show products near the top, so that I can start browsing without reading a full welcome section first.
2. As a shopper, I want a short store header with the season and pickup timing, so that I still know this is a May pickup preorder.
3. As a shopper, I want the store photo to stay secondary to the catalog, so that the plants are the main thing on the page.
4. As a shopper, I want the whole store page to scroll, so that I am not trapped in a frame inside the page.
5. As a desktop shopper, I want the product grid to use the page width, so that I can see more than two cramped columns.
6. As a mobile shopper, I want a two-column product grid that I can scroll with the page, so that browsing feels like a normal shop.
7. As a mobile shopper, I want product cards fully visible above any sticky bar, so that Add to Cart is not covered.
8. As a shopper, I want search, category, sort, and in-stock controls to stay reachable while I browse, so that I can refine the catalog without scrolling back to the top.
9. As a shopper, I want to switch between Everything, Fruit Trees, nuts, berries, rootstock, and supplies from the filter toolbar, so that I can change categories quickly. Desktop uses a chip row. Phone uses a category menu so the long names stay on screen.
10. As a Fruit Trees shopper, I want fruit still grouped by type, so that apples, pears, and the other fruit families stay easy to scan.
11. As a shopper, I want search to keep matching variety names and descriptions, so that finding a plant still works the same way.
12. As a shopper, I want a clear message when search or filters match nothing, so that an empty grid does not look broken.
13. As a shopper, I want in-stock-only to stay on by default, so that the catalog still opens on plants I can buy.
14. As a shopper, I want to turn in-stock-only off, so that I can still see unavailable plants.
15. As a shopper, I want A-Z and price-low-to-high sort to keep working, so that I can reorder the catalog.
16. As a shopper, I want in-stock plants to keep appearing before unavailable ones, so that the default order still favors what I can buy.
17. As a shopper, I want each product card to show a readable image, name, stock state, price, and Add to Cart, so that I can shop from the grid.
18. As a shopper, I want a size choice on the card when a variety has more than one size, so that I can add the size I want without opening details.
19. As a shopper, I want Add to Cart on the card to keep adding that plant, so that the fast path still works.
20. As a shopper, I want tapping a card to open product details, so that I can still read description, size, form, rootstock, and pollination.
21. As a shopper, I want the product details view to keep quantity and Add to Cart, so that I can add more than one from details.
22. As a shopper, I want product details to work on desktop and phone, so that the modal remains usable after the layout change.
23. As a shopper, I want a cart control in the site header with the current item count, so that I can open the cart from any public page.
24. As a shopper, I want that header cart count to update when I add, remove, or change quantity, so that the header matches the cart.
25. As a shopper, I want the header cart count to survive a refresh with the saved cart, so that persistence still shows in the new layout.
26. As a tablet shopper, I want the cart count visible, so that the mixed-width layout no longer hides it.
27. As a shopper, I want opening the cart to show the cart page immediately, so that I do not land on the store welcome block again.
28. As a shopper, I want the cart page to start with my items and order summary, so that reviewing the order is the first thing I see.
29. As a shopper, I want cart line names fully readable on a phone, so that “Cortland Nova Red” is not cut down to “Red”.
30. As a shopper, I want cart line images to show the same plant image as the catalog, so that lines do not fall back to a generic rootstock picture.
31. As a shopper, I want quantity steppers on cart lines, so that changing quantity is easier than a bare number field.
32. As a shopper, I want to remove a cart line, so that I can drop a plant I no longer want.
33. As a shopper, I want the cart page to scroll as one page, so that items are not trapped in a short inner scroller.
34. As a desktop shopper, I want the order summary beside the cart lines, so that totals stay in view while I edit the cart.
35. As a mobile shopper, I want cart lines first and the summary after, so that the phone layout stays a single column.
36. As a shopper, I want to apply and remove coupons on the cart page, so that checkout still uses the same discounts.
37. As a shopper, I want cart totals, coupon savings, and 14% tax to stay the same, so that the layout change does not change the price.
38. As a shopper, I want Proceed to Checkout to open checkout without the store welcome block, so that paying feels like the next step.
39. As a shopper, I want Return to Shop from the cart to take me back to the catalog, so that I can keep browsing.
40. As a shopper, I want an empty cart to say the cart is empty and offer a way back to the catalog, so that a blank cart is understandable.
41. As a shopper, I want checkout to start with contact, pickup, payment, and order summary, so that I am not asked to scroll through store marketing first.
42. As a shopper, I want Return to Cart from checkout to open the cart page, so that editing the order stays in the checkout flow.
43. As a shopper, I want card and e-transfer checkout to keep working, so that the layout change does not disturb payment.
44. As a shopper, I want thank-you to show the order confirmation without the store welcome block, so that the last step also feels finished.
45. As a shopper, I want advertised coupon codes and descriptions available on the catalog when sales are running, so that I can still find current deals.
46. As a shopper, I want a compact sales cue near the top of the catalog when advertised coupons exist, so that a sale is visible without opening a large accordion first. Each advertised coupon shows its code and short description on desktop and phone.
47. As a shopper, I want the plant guarantee text available from the store, so that I can still read the replacement and refund terms.
48. As a shopper, I want spring pickup details available from the store, so that I still know purchases are for May pickup.
49. As a shopper, I want pickup locations available from the catalog, so that I can see where and when I would collect an order.
50. As a shopper, I want each pickup location to show place, date, and time on desktop and mobile, so that desktop is not missing the schedule.
51. As a shopper, I want Store details reachable from cart and checkout, so that leaving the catalog does not hide coupons, guarantee, or pickup information.
52. As a shopper, I want Store details to open without covering the whole shopping task, so that I can read them and get back to products, cart, or checkout.
53. As a shopper, I want guarantee, pickup, and spring details closed until I ask for them, so that they stay available without pushing the catalog down.
54. As a keyboard shopper, I want category chips or the category menu, in-stock, Store details, and the header cart to be real buttons, selects, or links, so that I can use the store without a mouse.
55. As a phone shopper, I want product-detail facts readable without hover, so that size, form, rootstock, and pollination are not tooltip-only.
56. As a shopper on a mid-width screen, I want one store layout, so that I do not get a desktop catalog with a mobile header or the reverse.
57. As a shopper, I want moving between catalog, cart, and checkout to avoid a full-page Loading flash caused by the old store welcome image, so that those steps feel like page changes rather than reloads.
58. As a shopper, I want the saved cart and applied coupons to keep working after this layout change, so that a refresh still restores the order.
59. As a shopper, I want adding from the card and from product details to keep filling the same cart, so that both add paths still work.
60. As a shopper, I want inventory still checked before checkout, so that the current stock gate remains.
61. As the farm admin, I want catalog, inventory, coupons, pickup locations, and orders to keep coming from the current sheet-backed APIs, so that this work does not change farm operations.
62. As the farm admin, I want advertised coupon listing to stay advertised-only, so that this layout work does not reopen private coupon exposure.
63. As a later implementer, I want this work to leave server pricing, card complete, and e-transfer submit alone, so that payment trust stays on the already shipped checkout path.
64. As a later implementer, I want product URLs, add-to-cart stock limits, and thank-you order checks left for later, so that this pass stays a storefront layout change.
65. As a later implementer, I want the old nested catalog pane, inner catalog scroll, and store-only cart button retired, so that later store work starts from the simpler page layout.

## Implementation Decisions

- This PRD covers shopper storefront layout and the store shopping path: catalog, product details, cart, checkout shell, and thank-you shell. It does not change payment, pricing, or sheet writes.
- Catalog, cart, checkout, and thank-you are separate page experiences. The catalog may keep a short store header. Cart, checkout, and thank-you do not render the welcome block, sales accordion, guarantee accordion, or pickup marketing panel above their own content.
- Navigating among those store routes may scroll to the top of the destination page. That is correct once each page starts with its own content.
- The catalog uses normal page scroll. The fixed-height catalog pane and inner catalog scrollbar are removed. The store page is not wrapped in the old inset card frame.
- Store header on the catalog is short: store title, one or two lines of season and May pickup context, and an optional small photo on wide screens. The large welcome essay does not sit above the grid. On a phone the header uses one short May pickup line so the product grid starts higher.
- When advertised coupons exist, the catalog shows a compact sales strip with each code and its short description on desktop and phone. Full sales copy also lives in Store details.
- Store details is one disclosure available from the catalog, cart, and checkout. It contains current advertised sales, the guarantee, spring pickup details, and pickup locations. It starts closed, except the catalog sales strip which stays visible when sales exist.
- Pickup locations list place, date, and time on every viewport. Desktop no longer drops date and time.
- Guarantee, spring pickup, and pickup locations remain the current farm copy and sheet-backed location list. This PRD does not rewrite those policies.
- A cart link with item count is added to the site header on public pages. It opens the cart page. The in-catalog sidebar cart button and the mobile sticky category-and-cart bar are removed.
- Header cart count reads the same shared cart state the store already uses, including the persisted cart.
- Catalog filtering uses one toolbar: search, category, sort, and in-stock. Desktop uses a chip row. Phone and tablet use a category select so the long category names stay on screen. Choosing a category applies immediately.
- Fruit Trees keeps grouped family headings. Other categories stay a single grid.
- Search, in-stock default, sort options, variety grouping, and size grouping stay on the current catalog rules.
- If the current filters match no products, the catalog shows a no-matches message and a way to clear search or filters.
- Product cards are restyled for scanability: larger image, readable name, stock, price, optional size control, and Add to Cart. Hover gimmicks such as random image rotation are not required.
- Product details stay a modal. The modal keeps size, quantity, Add to Cart, description, and plant facts. Plant facts are visible as text on phone, not only through hover tooltips.
- Cart layout: desktop uses lines plus a sticky summary; mobile uses a single column. Cart lines show full names, the catalog image, size, price, quantity steppers, and remove. The cart item list is not capped to a short inner scroller.
- Cart image paths use the same public store-image URLs as the catalog.
- Checkout keeps the current contact, pickup, payment, coupon, tax, and card-fee behavior. Only the surrounding store welcome shell is removed. A compact order summary remains on checkout.
- Thank-you keeps the current card and e-transfer confirmation content. It is not wrapped in the store welcome block. This PRD does not add a real-order check.
- Store layout uses one breakpoint aligned with the header hamburger, so widths between the old 1000px and 1100px cuts no longer mix layouts. Other pages may keep their current cuts until a later site-wide pass.
- Interactive store controls introduced or restyled in this work are buttons, links, selects, or labeled inputs. Category chips, the mobile category select, and in-stock are included.
- Catalog data, pickup locations, advertised coupons, cart persistence, coupon lookup, inventory check on proceed-to-checkout, card checkout, and e-transfer checkout keep their current seams.
- No new API routes. No sheet schema changes. No change to tax, card fee, coupon stacking, or advertised versus private coupon rules.
- After this ships, the living context note should describe the catalog-first store, header cart, and separate cart and checkout pages.

## Testing Decisions

- A good test checks shopper-visible behavior: what appears first, whether the page or an inner pane scrolls, whether cart and checkout start on their own content, whether header cart count matches the cart, and whether sales, guarantee, pickup, and spring details can still be opened. It does not inspect component names, CSS class names, or internal state keys.
- There is no existing frontend automated suite for the storefront. The highest seam is the shopper store flow in the browser, on a desktop width and a phone width.
- Backend payment, coupon, and checkout tests stay as they are. This work does not change those HTTP contracts.
- Cover at the browser seam:
  - Open `/store`: products and the filter toolbar appear without a full-viewport welcome block. The page scrolls. There is no inner catalog scrollbar.
  - Search, category chips or the mobile category menu, Fruit Trees grouping, sort, and in-stock still change the grid. A nonsense search shows the no-matches message.
  - Add from a card and from product details: header cart count increases, and the cart page shows those lines after refresh.
  - Open cart from the header: the cart page starts with items and summary. The welcome block is absent. Names and images are readable on a phone.
  - Change quantity, remove a line, apply a coupon, and proceed to checkout: totals and coupons still behave as they do today. Checkout starts with checkout content.
  - Open Store details from catalog, cart, and checkout: sales, guarantee, spring pickup, and pickup locations with date and time are all readable.
  - Thank-you after a normal checkout path still shows confirmation content without the store welcome block.
  - Mid-width viewport around the old mixed layout: store uses one layout, and the header cart count remains visible.
- Smoke-check that card and e-transfer checkout can still be started. Full payment regression stays with the existing checkout trust work.

## Out of Scope

- Shareable product URLs or a dedicated product page. Product details stay a modal.
- Stock limits when adding to cart or changing quantity. Checkout inventory check stays as it is.
- Thank-you tied to a real order id.
- Server pricing, Stripe, e-transfer submit, inventory writes, and admin order handling.
- Cart persistence, coupon lookup, tax rate, card fee, or coupon stacking changes.
- Catalog fetch failure falling back to bundled sample data.
- Site-wide visual redesign of home, rentals, events, about, donate, or admin.
- Unifying every site breakpoint outside the store layout, except the store’s own mixed-width fix.
- Carousel dots and other non-store mobile leftovers.
- Hover-only tooltips outside the product details view.
- Removing the footer Admin link, secrets cleanup, booking trust, or event payment trust.
- A new frontend automated test suite.

## Further Notes

### Decisions locked for this iteration

The owner gave creative control for this pass, with one constraint: coupons, the guarantee, pickup locations, and spring pickup details must remain available. This PRD keeps those in a compact catalog sales strip plus Store details on catalog, cart, and checkout. Product details stay a modal. The catalog header stays short. The header cart is the main cart entry.

### Residual risk after this PRD

Shoppers can still add more than current stock until a later stock-limit pass. Products still have no shareable URL. Thank-you can still look like a confirmation without a real order. Catalog fetch failure can still show placeholder data. Those remain audit items.

### Testing seam

The owner will review the shopper store flow in the browser on desktop and phone. No dedicated automated frontend test is required for this PRD.
