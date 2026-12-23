const CART_STORAGE_KEY = "mapleGroveStoreCart";

const emptyCartState = () => ({
  cartContents: [],
  appliedCoupons: [],
  numItemsInCart: 0,
});

function canUseStorage() {
  return typeof window !== "undefined" && window.localStorage;
}

function isCartItem(item) {
  return (
    item &&
    typeof item === "object" &&
    typeof item.title === "string" &&
    item.title.trim() !== "" &&
    Number(item.numInCart) > 0
  );
}

function isAppliedCoupon(coupon) {
  return (
    coupon &&
    typeof coupon === "object" &&
    typeof coupon.code === "string" &&
    coupon.code.trim() !== "" &&
    Array.isArray(coupon.whenBuying)
  );
}

function countCartItems(cartContents) {
  return cartContents.reduce(
    (total, item) => total + (parseInt(item.numInCart, 10) || 0),
    0,
  );
}

export function loadCartState() {
  if (!canUseStorage()) {
    return emptyCartState();
  }

  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) {
      return emptyCartState();
    }

    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") {
      return emptyCartState();
    }

    const cartContents = Array.isArray(parsed.cartContents)
      ? parsed.cartContents.filter(isCartItem)
      : [];
    const appliedCoupons = Array.isArray(parsed.appliedCoupons)
      ? parsed.appliedCoupons.filter(isAppliedCoupon)
      : [];

    if (cartContents.length === 0) {
      return emptyCartState();
    }

    return {
      cartContents,
      appliedCoupons,
      numItemsInCart: countCartItems(cartContents),
    };
  } catch (error) {
    return emptyCartState();
  }
}

export function saveCartState({ cartContents, appliedCoupons }) {
  if (!canUseStorage()) {
    return;
  }

  try {
    window.localStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify({
        cartContents: cartContents || [],
        appliedCoupons: appliedCoupons || [],
      }),
    );
  } catch (error) {
    // Ignore quota or private-mode write failures; the in-memory cart still works.
  }
}
