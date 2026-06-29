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
  const fromKeyFuture = parseInt(
    getAdminSetting(adminSettings, "MAX_FUTURE_DAYS"),
    10,
  );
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
  const weekdayRaw = normalized.weekday_nightly_rate;
  const weekdayNightlyRate = parseFloat(weekdayRaw);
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
    weekdayNightlyRate:
      weekdayRaw !== undefined &&
      weekdayRaw !== null &&
      weekdayRaw.toString().trim() !== "" &&
      Number.isFinite(weekdayNightlyRate)
        ? weekdayNightlyRate
        : null,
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
      weekdayNightlyRate: null,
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
      weekdayNightlyRate: null,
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

function enrichGiftEconomyCleaningFee(property, adminSettings) {
  if (!property || property.pricingModel === "fixed_nightly") {
    return property;
  }
  if (property.cleaningFee > 0) {
    return property;
  }

  const globalCleaning =
    parseFloat(getAdminSetting(adminSettings, "CLEANING FEE")) || 40;
  const chargeKey =
    property.propertyId === "dome"
      ? "CHARGE_DOME_CLEANING_FEE"
      : property.propertyId === "yurt"
        ? "CHARGE_YURT_CLEANING_FEE"
        : null;

  if (chargeKey && getAdminSetting(adminSettings, chargeKey) === "YES") {
    return { ...property, cleaningFee: globalCleaning };
  }

  return property;
}

function parseLocalDate(dateInput) {
  if (typeof dateInput === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dateInput)) {
    const [year, month, day] = dateInput.split("-").map(Number);
    return new Date(year, month - 1, day);
  }
  return new Date(dateInput);
}

function countNights(startDate, endDate) {
  const start = parseLocalDate(startDate);
  const end = parseLocalDate(endDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return 0;
  }
  return Math.max(
    0,
    Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)),
  );
}

function isWeekdayNight(date) {
  const day = date.getDay();
  return day >= 0 && day <= 4;
}

function roundMoney(amount) {
  return Math.round(amount * 100) / 100;
}

function calculateNightlyBreakdown(property, startDate, endDate) {
  const nightlyRate = property?.nightlyRate ?? 0;
  const weekdayRate = property?.weekdayNightlyRate;
  const hasWeekdayRateOverride =
    weekdayRate !== null && weekdayRate !== undefined;

  const nights = countNights(startDate, endDate);
  if (!hasWeekdayRateOverride) {
    return {
      nights,
      weekdayNights: 0,
      weekendNights: nights,
      weekdayNightlyRate: null,
      weekdaySubtotal: 0,
      weekendSubtotal: roundMoney(nightlyRate * nights),
      nightlySubtotal: roundMoney(nightlyRate * nights),
      hasWeekdayRateOverride: false,
    };
  }

  const start = parseLocalDate(startDate);
  const end = parseLocalDate(endDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return {
      nights: 0,
      weekdayNights: 0,
      weekendNights: 0,
      weekdayNightlyRate: weekdayRate,
      weekdaySubtotal: 0,
      weekendSubtotal: 0,
      nightlySubtotal: 0,
      hasWeekdayRateOverride: true,
    };
  }

  let weekdayNights = 0;
  let weekendNights = 0;
  let weekdaySubtotal = 0;
  let weekendSubtotal = 0;
  const current = new Date(start);

  while (current < end) {
    if (isWeekdayNight(current)) {
      weekdayNights += 1;
      weekdaySubtotal += weekdayRate;
    } else {
      weekendNights += 1;
      weekendSubtotal += nightlyRate;
    }
    current.setDate(current.getDate() + 1);
  }

  return {
    nights: weekdayNights + weekendNights,
    weekdayNights,
    weekendNights,
    weekdayNightlyRate: weekdayRate,
    weekdaySubtotal: roundMoney(weekdaySubtotal),
    weekendSubtotal: roundMoney(weekendSubtotal),
    nightlySubtotal: roundMoney(weekdaySubtotal + weekendSubtotal),
    hasWeekdayRateOverride: true,
  };
}

function calculateBookingQuote(property, startDate, endDate) {
  const pricingModel = property?.pricingModel || "gift_economy";
  const cleaningFee = property?.cleaningFee ?? 0;
  const nightlyRate = property?.nightlyRate ?? 0;
  const isFixedNightly = pricingModel === "fixed_nightly";

  const nightlyBreakdown = isFixedNightly
    ? calculateNightlyBreakdown(property, startDate, endDate)
    : {
        nights: countNights(startDate, endDate),
        weekdayNights: 0,
        weekendNights: 0,
        weekdayNightlyRate: null,
        weekdaySubtotal: 0,
        weekendSubtotal: 0,
        nightlySubtotal: 0,
        hasWeekdayRateOverride: false,
      };

  // gift_economy: cleaning fee only (no nightly accommodation charge)
  const accommodationSubtotal = isFixedNightly
    ? nightlyBreakdown.nightlySubtotal
    : 0;
  const subtotal = roundMoney(cleaningFee + accommodationSubtotal);
  const hst = roundMoney(subtotal * 0.14);

  const preCreditTotal = roundMoney(subtotal + hst);
  const creditCardFee = roundMoney(preCreditTotal * 0.03);
  const etransferTotal = preCreditTotal;
  const creditCardTotal = roundMoney(preCreditTotal + creditCardFee);

  return {
    nights: nightlyBreakdown.nights,
    pricingModel,
    cleaningFee,
    nightlyRate,
    weekdayNightlyRate: nightlyBreakdown.weekdayNightlyRate,
    weekdayNights: nightlyBreakdown.weekdayNights,
    weekendNights: nightlyBreakdown.weekendNights,
    weekdaySubtotal: nightlyBreakdown.weekdaySubtotal,
    weekendSubtotal: nightlyBreakdown.weekendSubtotal,
    hasWeekdayRateOverride: nightlyBreakdown.hasWeekdayRateOverride,
    nightlySubtotal: nightlyBreakdown.nightlySubtotal,
    subtotal,
    hst,
    creditCardFee,
    etransferTotal,
    creditCardTotal,
    requiresPayment: etransferTotal > 0,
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

  return properties.map((p) => enrichGiftEconomyCleaningFee(p, adminSettings));
}

async function getPropertyById(auth, readDataFromSheet, propertyId) {
  const properties = await getProperties(auth, readDataFromSheet);
  const id = (propertyId || "").toString().trim().toLowerCase();
  return properties.find((p) => p.propertyId === id) || null;
}

async function getResolvedBookingBounds(auth, readDataFromSheet, propertyId) {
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
  countNights,
  calculateBookingQuote,
};
