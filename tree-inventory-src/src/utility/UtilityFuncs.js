export function getInventoryForVariety(variety, storeData, size = null) {
  // Loop through each category in storeData
  for (const categoryKey in storeData) {
    const category = storeData[categoryKey];

    // Check if the category has subcategories
    if (categoryKey === "fruit trees") {
      // Handle subcategories for fruit trees
      for (const subcategoryKey in category) {
        const items = category[subcategoryKey];
        // Find the item in the current subcategory's items array
        const item = items.find(
          (item) =>
            item.Variety === variety && (size === null || item.Size === size),
        );
        if (item) {
          // If the item is found, return its Inventory
          return parseInt(item.Inventory, 10);
        }
      }
    } else {
      // Handle categories without subcategories
      const items = category;
      const item = items.find(
        (item) =>
          item.Variety === variety && (size === null || item.Size === size),
      );
      if (item) {
        // If the item is found, return its Inventory
        return parseInt(item.Inventory, 10);
      }
    }
  }

  // If the item is not found in any category or subcategory, return null
  return null;
}

export const formatCurrency = (value) => {
  return new Intl.NumberFormat("en-CA", {
    style: "currency",
    currency: "CAD",
  }).format(value);
};

const PICKUP_PLACEHOLDER = /^(tba|tbd|na|n\/a|-)$/i;

export function formatPickupSchedule(date, time) {
  const clean = (value) => {
    const text = String(value || "")
      .trim()
      .replace(/\s+-\s*$/, "")
      .trim();
    if (!text || PICKUP_PLACEHOLDER.test(text)) {
      return "";
    }
    return text;
  };

  return [clean(date), clean(time)].filter(Boolean).join(", ");
}
