const { priceStoreCart } = require("./storeCheckoutPricing");

function formatCurrency(value) {
  return new Intl.NumberFormat("en-CA", {
    style: "currency",
    currency: "CAD",
  }).format(value);
}

function inventoryKey(title, size) {
  return size ? `${title}|${size}` : title;
}

function cartItemsToInventoryMap(items) {
  return (items || []).reduce((map, item) => {
    const key = inventoryKey(item.title, item.size);
    map[key] = (map[key] || 0) + Number(item.quantity || item.numInCart || 0);
    return map;
  }, {});
}

function formatItemsPurchased(items) {
  return (items || [])
    .map((item) => {
      const quantity = item.quantity || item.numInCart;
      return `${item.size ? `${item.size} - ` : ""}${item.title} (${quantity})`;
    })
    .join("\n");
}

function parseItemsPurchased(itemsPurchased) {
  const map = {};
  String(itemsPurchased || "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .forEach((line) => {
      const sized = line.match(/^(.*) - (.*) \((\d+)\)$/);
      if (sized) {
        map[inventoryKey(sized[2], sized[1])] = parseInt(sized[3], 10);
        return;
      }
      const unsized = line.match(/^(.*) \((\d+)\)$/);
      if (unsized) {
        map[unsized[1]] = parseInt(unsized[2], 10);
      }
    });
  return map;
}

function checkStock(lines) {
  for (const line of lines || []) {
    if (line.quantity > line.inventory) {
      return {
        error: `Not enough stock for ${line.size ? `${line.size} - ` : ""}${line.title}`,
      };
    }
  }
  return {};
}

function newOrderId() {
  return String(Math.floor(Math.random() * 9000000000) + 1000000000);
}

function buildStoreOrderRow({
  name,
  email,
  phone,
  pickupLocation,
  items,
  total,
  paidWith,
  orderId,
}) {
  return [
    new Date().toLocaleDateString("en-CA"),
    String(name || "").trim(),
    String(email || "").trim(),
    String(phone || "").trim(),
    formatCurrency(total),
    pickupLocation,
    formatItemsPurchased(items),
    orderId,
    paidWith,
  ];
}

function requireCheckoutFields({ name, email, phone, pickupLocation }) {
  if (!String(name || "").trim() || !String(email || "").trim()) {
    return { error: "Name and email are required" };
  }
  if (!String(phone || "").trim() || !String(pickupLocation || "").trim()) {
    return { error: "Phone and pickup location are required" };
  }
  return {};
}

async function loadPricedCart(sheetsApi, { items, couponCodes }) {
  const auth = await sheetsApi.authorize();
  const storeRows = await sheetsApi.readDataFromSheet(auth, "Store");
  const coupons = await sheetsApi.readDataFromSheet(auth, "Coupons");
  const priced = priceStoreCart({
    items,
    couponCodes,
    storeRows: storeRows || [],
    coupons: coupons || [],
  });
  return { auth, priced };
}

function compactMetadataValue(value) {
  const serialized = JSON.stringify(value);
  return serialized.length <= 500 ? serialized : "";
}

module.exports = {
  formatCurrency,
  inventoryKey,
  cartItemsToInventoryMap,
  formatItemsPurchased,
  parseItemsPurchased,
  checkStock,
  newOrderId,
  buildStoreOrderRow,
  requireCheckoutFields,
  loadPricedCart,
  compactMetadataValue,
};
