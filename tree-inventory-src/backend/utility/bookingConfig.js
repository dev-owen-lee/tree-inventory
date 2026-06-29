const DEFAULT_BOUNDS = {
  MAX_FUTURE_DAYS: 60,
  MAX_BOOKING_DURATION: 5,
};

const DEFAULT_DOME_HEADER =
  "We're offering this space for up to two nights within the next two weeks on a gift-economy basis.";
const DEFAULT_DOME_BODY =
  "That means you'll pay a booking/cleaning fee, and after your stay you can give back in whatever way feels fair, reasonable, or inspiring—whether that's a monetary gift, a non-monetary gift, or a work exchange during your visit.";
const DEFAULT_YURT_HEADER =
  "We're offering this space for up to two nights within the next two weeks on a gift-economy basis.";
const DEFAULT_YURT_BODY =
  "This yurt is available free of charge. After your stay you can give back in whatever way feels fair, reasonable, or inspiring—whether that's a monetary gift, a non-monetary gift, or a work exchange during your visit.";

function normalizeKey(key) {
  return (key || "").toString().trim().toLowerCase().replace(/\s+/g, "_");
}

function getAdminSetting(adminSettings, key) {
  if (!Array.isArray(adminSettings)) return null;
  const normalized = normalizeKey(key);
  const row = adminSettings.find((s) => {
    const rowKey = s.key ?? s.KEY ?? s.Key;
    return normalizeKey(rowKey) === normalized;
  });
  if (!row) return null;
  return row.value ?? row.VALUE ?? row.Value ?? null;
}

function getGlobalBookingBounds(adminSettings) {
  const fromKeyFuture = parseInt(getAdminSetting(adminSettings, "MAX_FUTURE_DAYS"), 10);
  const fromKeyDuration = parseInt(
    getAdminSetting(adminSettings, "MAX_BOOKING_DURATION"),
    10,
  );

  const legacyFuture = parseInt(adminSettings?.[0]?.value, 10);
  const legacyDuration = parseInt(adminSettings?.[1]?.value, 10);

  return {
    MAX_FUTURE_DAYS:
      fromKeyFuture || legacyFuture || DEFAULT_BOUNDS.MAX_FUTURE_DAYS,
    MAX_BOOKING_DURATION:
      fromKeyDuration || legacyDuration || DEFAULT_BOUNDS.MAX_BOOKING_DURATION,
  };
}

function normalizePropertyRow(row) {
  const normalized = {};
  Object.entries(row || {}).forEach(([key, value]) => {
    normalized[normalizeKey(key)] = value;
  });

  const cleaningFee = parseFloat(normalized.cleaning_fee);
  const nightlyRate = parseFloat(normalized.nightly_rate);
  const maxFutureDays = parseInt(normalized.max_future_days, 10);
  const maxBookingDuration = parseInt(normalized.max_booking_duration, 10);

  return {
    propertyId: (normalized.property_id || "").toString().trim().toLowerCase(),
    displayName: (normalized.display_name || "").toString().trim(),
    pricingModel: (normalized.pricing_model || "gift_economy")
      .toString()
      .trim()
      .toLowerCase(),
    cleaningFee: Number.isFinite(cleaningFee) ? cleaningFee : 0,
    nightlyRate: Number.isFinite(nightlyRate) ? nightlyRate : 0,
    displayPrice: (normalized.display_price || "").toString().trim(),
    paymentHeader: (normalized.payment_header || "").toString().trim(),
    paymentBody: (normalized.payment_body || "").toString().trim(),
    maxFutureDays: Number.isFinite(maxFutureDays) ? maxFutureDays : null,
    maxBookingDuration: Number.isFinite(maxBookingDuration)
      ? maxBookingDuration
      : null,
  };
}

function buildFallbackProperties(adminSettings) {
  const globalCleaning =
    parseFloat(getAdminSetting(adminSettings, "CLEANING FEE")) || 40;
  const chargeDome =
    getAdminSetting(adminSettings, "CHARGE_DOME_CLEANING_FEE") === "YES";
  const chargeYurt =
    getAdminSetting(adminSettings, "CHARGE_YURT_CLEANING_FEE") === "YES";

  return [
    {
      propertyId: "dome",
      displayName: "Dome",
      pricingModel: "gift_economy",
      cleaningFee: chargeDome ? globalCleaning : 0,
      nightlyRate: 0,
      displayPrice: "$40 Minimum + Pay-What-Feels-Right",
      paymentHeader:
        getAdminSetting(adminSettings, "DOME_PAYMENT_INFORMATION_HEADER") ||
        DEFAULT_DOME_HEADER,
      paymentBody:
        getAdminSetting(adminSettings, "DOME_PAYMENT_INFORMATION_BODY") ||
        DEFAULT_DOME_BODY,
      maxFutureDays: null,
      maxBookingDuration: null,
    },
    {
      propertyId: "yurt",
      displayName: "Yurt",
      pricingModel: "gift_economy",
      cleaningFee: chargeYurt ? globalCleaning : 0,
      nightlyRate: 0,
      displayPrice: "Pay-What-Feels-Right",
      paymentHeader:
        getAdminSetting(adminSettings, "YURT_PAYMENT_INFORMATION_HEADER") ||
        DEFAULT_YURT_HEADER,
      paymentBody:
        getAdminSetting(adminSettings, "YURT_PAYMENT_INFORMATION_BODY") ||
        DEFAULT_YURT_BODY,
      maxFutureDays: null,
      maxBookingDuration: null,
    },
  ];
}

function resolveBookingBounds(globalBounds, property) {
  return {
    MAX_FUTURE_DAYS: property?.maxFutureDays ?? globalBounds.MAX_FUTURE_DAYS,
    MAX_BOOKING_DURATION:
      property?.maxBookingDuration ?? globalBounds.MAX_BOOKING_DURATION,
  };
}

async function getProperties(auth, readDataFromSheet) {
  let adminSettings = [];
  try {
    adminSettings = (await readDataFromSheet(auth, "Admin")) || [];
  } catch (error) {
    console.warn("bookingConfig: Could not read Admin sheet:", error.message);
  }

  let sheetRows = [];
  try {
    sheetRows = (await readDataFromSheet(auth, "Properties")) || [];
  } catch (error) {
    console.warn(
      "bookingConfig: Properties sheet not found, using Admin fallback:",
      error.message,
    );
  }

  const properties = sheetRows
    .map(normalizePropertyRow)
    .filter((p) => p.propertyId);

  if (properties.length === 0) {
    return buildFallbackProperties(adminSettings);
  }

  return properties;
}

async function getPropertyById(auth, readDataFromSheet, propertyId) {
  const properties = await getProperties(auth, readDataFromSheet);
  const id = (propertyId || "").toString().trim().toLowerCase();
  return properties.find((p) => p.propertyId === id) || null;
}

async function getResolvedBookingBounds(
  auth,
  readDataFromSheet,
  propertyId,
) {
  let adminSettings = [];
  try {
    adminSettings = (await readDataFromSheet(auth, "Admin")) || [];
  } catch (error) {
    console.warn("bookingConfig: Could not read Admin sheet:", error.message);
  }

  const globalBounds = getGlobalBookingBounds(adminSettings);
  if (!propertyId) return globalBounds;

  const property = await getPropertyById(auth, readDataFromSheet, propertyId);
  return resolveBookingBounds(globalBounds, property);
}

module.exports = {
  DEFAULT_BOUNDS,
  getAdminSetting,
  getGlobalBookingBounds,
  getProperties,
  getPropertyById,
  getResolvedBookingBounds,
  normalizePropertyRow,
  resolveBookingBounds,
};
