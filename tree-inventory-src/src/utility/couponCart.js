export function cartTitlesByQuantity(cartItems) {
  return (cartItems || []).flatMap((item) => {
    const quantity = parseInt(item.numInCart, 10) || 0;
    return Array(Math.max(0, quantity)).fill(item.title);
  });
}

export function isCouponValidForCart(cartItems, whenBuying) {
  if (!Array.isArray(whenBuying)) {
    return false;
  }

  const remainingTitles = cartTitlesByQuantity(cartItems);

  return whenBuying.every((conditionGroup) => {
    if (!Array.isArray(conditionGroup)) {
      return false;
    }

    return conditionGroup.some((title) => {
      const index = remainingTitles.indexOf(title);
      if (index > -1) {
        remainingTitles.splice(index, 1);
        return true;
      }
      return false;
    });
  });
}

export function couponsValidForCart(cartItems, coupons) {
  if (!Array.isArray(coupons) || !cartItems || cartItems.length === 0) {
    return [];
  }

  return coupons.filter((coupon) =>
    isCouponValidForCart(cartItems, coupon.whenBuying),
  );
}
