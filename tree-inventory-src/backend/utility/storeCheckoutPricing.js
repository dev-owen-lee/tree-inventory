const TAX_RATE = 0.14;
const CARD_FEE_RATE = 0.03;

function findStoreItem(storeRows, title, size) {
  return (storeRows || []).find(
    (row) =>
      row.Variety === title && String(row.Size || "") === String(size || ""),
  );
}

function couponCode(coupon) {
  return String(coupon.CODE || coupon.code || "").trim();
}

function parseCouponConditions(whenBuying) {
  if (!whenBuying || String(whenBuying).trim() === "") {
    return [];
  }
  return String(whenBuying)
    .split("\nAND \n")
    .map((group) => group.split(", "));
}

function couponApplies(cartTitles, whenBuying) {
  const remainingTitles = [...cartTitles];
  return parseCouponConditions(whenBuying).every((conditionGroup) =>
    conditionGroup.some((title) => {
      const index = remainingTitles.indexOf(title);
      if (index === -1) {
        return false;
      }
      remainingTitles.splice(index, 1);
      return true;
    }),
  );
}

function toCents(amount) {
  return Math.round(parseFloat(Number(amount).toFixed(2)) * 100);
}

function priceStoreCart({ items, couponCodes, storeRows, coupons }) {
  if (!Array.isArray(items) || items.length === 0) {
    return { error: "Cart is empty" };
  }

  let subtotal = 0;
  const cartTitles = [];
  const lines = [];
  for (const item of items) {
    const quantity = Number(item.quantity);
    if (!Number.isInteger(quantity) || quantity < 1) {
      return { error: "Invalid quantity" };
    }

    const row = findStoreItem(storeRows, item.title, item.size);
    if (!row) {
      return { error: "Item not found" };
    }

    const price = parseFloat(row.Price);
    if (!Number.isFinite(price) || price < 0) {
      return { error: "Invalid price" };
    }
    subtotal += price * quantity;
    for (let i = 0; i < quantity; i += 1) {
      cartTitles.push(item.title);
    }
    lines.push({
      title: item.title,
      size: item.size || "",
      quantity,
      inventory: parseInt(row.Inventory, 10) || 0,
    });
  }

  let couponSavings = 0;
  const codes = Array.isArray(couponCodes) ? couponCodes : [];
  const seenCodes = new Set();
  for (const code of codes) {
    const normalizedCode = String(code || "").trim();
    if (seenCodes.has(normalizedCode)) {
      return { error: "Coupon already applied" };
    }
    seenCodes.add(normalizedCode);
    const coupon = (coupons || []).find(
      (entry) => couponCode(entry) === normalizedCode,
    );
    if (!coupon) {
      return { error: "Coupon not found" };
    }
    if (!couponApplies(cartTitles, coupon["WHEN BUYING"])) {
      return { error: "Coupon conditions not met" };
    }
    couponSavings += parseFloat(coupon["DOLLARS SAVED"]) || 0;
  }

  const afterCoupons = subtotal - couponSavings;
  const tax = afterCoupons * TAX_RATE;
  const credit = (afterCoupons + tax) * CARD_FEE_RATE;
  const total = afterCoupons + tax + credit;
  const eTransferTotal = afterCoupons + tax;
  const amount = toCents(total);
  const eTransferAmount = toCents(eTransferTotal);
  if (amount <= 0) {
    return { error: "Invalid total" };
  }

  return {
    amount,
    eTransferAmount,
    subtotal,
    couponSavings,
    tax,
    credit,
    total,
    eTransferTotal,
    lines,
  };
}

module.exports = { priceStoreCart, findStoreItem };
