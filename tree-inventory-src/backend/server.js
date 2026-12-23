require("dotenv").config();
const express = require("express");
const process = require("process");
const cookieParser = require("cookie-parser");
const { rateLimit } = require("express-rate-limit");
const sheetsApi = require("./utility/GoogleSheetsAPI");
const {
  credentialsMatch,
  isAdminRequest,
  requireAdmin,
  requireAdminForPrivateEvents,
  setSessionCookie,
  clearSessionCookie,
} = require("./utility/adminAuth");
const app = express();
const cors = require("cors");
app.use(express.json());
app.use(cookieParser());
const port = process.env.PORT || 8080;
const stripe = require("./utility/stripeClient");
const { priceStoreCart } = require("./utility/storeCheckoutPricing");
const {
  cartItemsToInventoryMap,
  checkStock,
  newOrderId,
  buildStoreOrderRow,
  requireCheckoutFields,
  loadPricedCart,
  compactMetadataValue,
  parseItemsPurchased,
  formatCurrency,
} = require("./utility/storeCheckoutFulfillment");

const { google } = require("googleapis");
const path = require("path");
const fs = require("fs");
const ICAL = require("ical.js");
const {
  getProperties,
  getPropertyById,
  getResolvedBookingBounds,
  calculateBookingQuote,
} = require("./utility/bookingConfig");

const allowedOrigins = [
  "https://maplegrovepermaculture.com",
  "https://www.maplegrovepermaculture.com",
  "https://maple-grove-permaculture-jqm8i27p9-owenlee-dev.vercel.app",
  "http://localhost:3000",
  ...(process.env.CORS_ORIGINS || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
];

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
  }),
);

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === "test" ? 1000 : 10,
  standardHeaders: true,
  legacyHeaders: false,
});

app.post("/admin/login", loginLimiter, (req, res) => {
  const { username, password } = req.body || {};
  if (!credentialsMatch(username, password) || !process.env.SESSION_SECRET) {
    return res.status(401).json({ error: "Invalid username or password" });
  }
  setSessionCookie(res);
  res.json({ success: true });
});

app.post("/admin/logout", (req, res) => {
  clearSessionCookie(res);
  res.json({ success: true });
});

app.get("/admin/session", (req, res) => {
  res.json({ isAdmin: isAdminRequest(req) });
});

function isAdvertisedCoupon(coupon) {
  return (
    String(coupon.ADVERTISED || coupon.advertised || "").toUpperCase() === "TRUE"
  );
}

function couponCode(coupon) {
  return String(coupon.CODE || coupon.code || "").trim();
}

//GOOGLE SHEETS
//~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~

app.get("/about", (req, res) => {
  res.json({ apiKey: process.env.GOOGLE_MAPS_EMBED_API_KEY || "" });
});

app.get("/google-sheets/store-data", async (req, res) => {
  try {
    //error in authorize
    const auth = await sheetsApi.authorize();
    const data = await sheetsApi.readStore(auth, "Store");
    res.json(data);
  } catch (error) {
    console.error(
      "server.js: The API returned an error while fetching store data: " +
        error,
    );
    res.status(500).send("Error retrieving data");
  }
});
app.get("/google-sheets/pickup-locations", async (req, res) => {
  try {
    const auth = await sheetsApi.authorize();
    const data = await sheetsApi.readDataFromSheet(auth, "Pickup-Locations");
    res.json(data || []);
  } catch (error) {
    console.error(
      "server.js: The API returned an error when fetching pickup locations: " +
        error,
    );
    res.status(500).send("Error retrieving pickup locations");
  }
});

app.post("/google-sheets/get-order-details", requireAdmin, async (req, res) => {
  try {
    const orderId = req.body.orderId;
    if (!orderId) {
      return res.status(400).send("OrderID is required");
    }

    const auth = await sheetsApi.authorize();
    const orderDetails = await sheetsApi.getOrderDetails(auth, orderId);

    if (orderDetails) {
      res.json(orderDetails);
    } else {
      res.status(404).send("Order not found");
    }
  } catch (error) {
    console.error("Error:", error);
    res.status(500).send("Internal Server Error");
  }
});

app.get("/google-sheets/pending-etransfers", requireAdmin, async (req, res) => {
  try {
    const auth = await sheetsApi.authorize();
    const data = await sheetsApi.readDataFromSheet(auth, "Pending-E-Transfers");
    res.json(data || []);
  } catch (error) {
    console.error(
      "server.js: The API returned an error when fetching pending etransfers: " +
        error,
    );
    res.status(500).send("Error retrieving pending etransfers");
  }
});

app.get("/google-sheets/properties", async (req, res) => {
  try {
    const auth = await sheetsApi.authorize();
    const properties = await getProperties(auth, sheetsApi.readDataFromSheet);
    res.json(properties);
  } catch (error) {
    console.error(
      "server.js: The API returned an error when fetching properties: " + error,
    );
    res.status(500).send("Error retrieving properties");
  }
});

app.post(
  "/google-sheets/properties/create-payment-intent",
  async (req, res) => {
    try {
      const { propertyId, startDate, endDate } = req.body;
      if (!propertyId || !startDate || !endDate) {
        return res
          .status(400)
          .json({ error: "propertyId, startDate, and endDate are required" });
      }

      const auth = await sheetsApi.authorize();
      const property = await getPropertyById(
        auth,
        sheetsApi.readDataFromSheet,
        propertyId,
      );
      if (!property) {
        return res.status(404).json({ error: "Property not found" });
      }

      const quote = calculateBookingQuote(property, startDate, endDate);
      if (!quote.requiresPayment || quote.creditCardTotal <= 0) {
        return res
          .status(400)
          .json({ error: "No payment required for this booking" });
      }

      const paymentIntent = await stripe.paymentIntents.create({
        currency: "CAD",
        amount: Math.round(quote.creditCardTotal * 100),
        automatic_payment_methods: { enabled: true },
        metadata: {
          propertyId,
          startDate,
          endDate,
          bookingType: "property",
        },
      });

      res.json({
        clientSecret: paymentIntent.client_secret,
        quote,
      });
    } catch (error) {
      console.error(
        "server.js: Error creating property booking payment intent:",
        error,
      );
      res.status(400).send({ error: { message: error.message } });
    }
  },
);

app.get("/google-sheets/properties/:propertyId/quote", async (req, res) => {
  try {
    const propertyId = decodeURIComponent(req.params.propertyId);
    const { startDate, endDate } = req.query;
    if (!startDate || !endDate) {
      return res
        .status(400)
        .json({ error: "startDate and endDate are required" });
    }

    const auth = await sheetsApi.authorize();
    const property = await getPropertyById(auth, sheetsApi.readDataFromSheet, propertyId);
    if (!property) {
      return res.status(404).json({ error: "Property not found" });
    }

    const quote = calculateBookingQuote(property, startDate, endDate);
    res.json(quote);
  } catch (error) {
    console.error(
      "server.js: The API returned an error when calculating booking quote: " +
        error,
    );
    res.status(500).send("Error calculating booking quote");
  }
});

app.get("/google-sheets/properties/:propertyId", async (req, res) => {
  try {
    const propertyId = decodeURIComponent(req.params.propertyId);
    const auth = await sheetsApi.authorize();
    const property = await getPropertyById(auth, sheetsApi.readDataFromSheet, propertyId);
    if (!property) {
      return res.status(404).json({ error: "Property not found" });
    }
    res.json(property);
  } catch (error) {
    console.error(
      "server.js: The API returned an error when fetching property: " + error,
    );
    res.status(500).send("Error retrieving property");
  }
});

app.get("/google-sheets/booking-bounds", async (req, res) => {
  try {
    const { propertyId } = req.query;
    const auth = await sheetsApi.authorize();
    const bounds = await getResolvedBookingBounds(
      auth,
      sheetsApi.readDataFromSheet,
      propertyId,
    );
    res.json(bounds);
  } catch (error) {
    console.error(
      "server.js: The API returned an error when fetching booking bounds: " +
        error,
    );
    res.status(500).send("Error retrieving booking bounds");
  }
});

app.get("/google-sheets/valid-coupons", async (req, res) => {
  try {
    const auth = await sheetsApi.authorize();
    const data = await sheetsApi.readDataFromSheet(auth, "Coupons");
    res.json((data || []).filter(isAdvertisedCoupon));
  } catch (error) {
    console.error(
      "server.js: The API returned an error when fetching valid coupons: " +
        error,
    );
    res.status(500).send("Error retrieving valid coupons");
  }
});

app.get("/google-sheets/coupons", requireAdmin, async (req, res) => {
  try {
    const auth = await sheetsApi.authorize();
    const data = await sheetsApi.readDataFromSheet(auth, "Coupons");
    res.json(data || []);
  } catch (error) {
    console.error(
      "server.js: The API returned an error when fetching coupons: " + error,
    );
    res.status(500).send("Error retrieving coupons");
  }
});

app.post("/google-sheets/lookup-coupon", async (req, res) => {
  try {
    const code = String(req.body?.code || "").trim();
    if (!code) {
      return res.status(400).json({ error: "code is required" });
    }

    const auth = await sheetsApi.authorize();
    const data = await sheetsApi.readDataFromSheet(auth, "Coupons");
    const coupon = (data || []).find((entry) => couponCode(entry) === code);
    if (!coupon) {
      return res.status(404).json({ error: "Coupon not found" });
    }
    res.json(coupon);
  } catch (error) {
    console.error(
      "server.js: The API returned an error when looking up a coupon: " + error,
    );
    res.status(500).send("Error looking up coupon");
  }
});

app.post("/google-sheets/add-coupon", requireAdmin, async (req, res) => {
  try {
    const auth = await sheetsApi.authorize();
    await sheetsApi.appendData(auth, "Coupons", Object.values(req.body));
    res.status(200).json({ success: true });
  } catch (error) {
    console.error(
      "server.js: The API returned an error when adding a coupon: " + error,
    );
    res.status(500).send("Error retrieving pickup locations");
  }
});

app.post("/google-sheets/confirm-orders", requireAdmin, async (req, res) => {
  try {
    const auth = await sheetsApi.authorize();
    await sheetsApi.confirmOrders(auth, "Pending-E-Transfers", req.body);
    res.status(200).json({ message: "Orders confirmed successfully." });
  } catch (error) {
    console.error(
      "server.js: The API returned an error when confirming etransfer orders: " +
        error,
    );
  }
});

app.post("/google-sheets/remove-order", requireAdmin, async (req, res) => {
  try {
    const auth = await sheetsApi.authorize();
    await sheetsApi.removeOrder(auth, "Pending-E-Transfers", req.body.orderId);
    res.status(200).json({ message: "Order Removed Successfully." });
  } catch (error) {
    console.error(
      "server.js: The API returned an error when removing an order: " + error,
    );
  }
});

app.post("/google-sheets/add-report", (_req, res) => {
  res.status(403).json({ error: "This route is closed" });
});

app.post("/google-sheets/update-inventory", (_req, res) => {
  res.status(403).json({ error: "This route is closed" });
});

app.post("/google-sheets/add-pending-etransfer", (_req, res) => {
  res.status(403).json({ error: "This route is closed" });
});

app.post("/google-sheets/submit-store-etransfer", async (req, res) => {
  try {
    const fields = requireCheckoutFields(req.body || {});
    if (fields.error) {
      return res.status(400).json({ error: fields.error });
    }

    const { auth, priced } = await loadPricedCart(sheetsApi, req.body || {});
    if (priced.error) {
      return res.status(400).json({ error: priced.error });
    }
    const stock = checkStock(priced.lines);
    if (stock.error) {
      return res.status(400).json({ error: stock.error });
    }

    const orderId = newOrderId();
    const row = buildStoreOrderRow({
      ...req.body,
      items: req.body.items,
      total: priced.eTransferTotal,
      paidWith: "Debit",
      orderId,
    });
    await sheetsApi.appendData(auth, "Pending-E-Transfers", row);
    await sheetsApi.appendData(auth, "Order-Reports", row);
    await sheetsApi.updateInventory(
      auth,
      cartItemsToInventoryMap(req.body.items),
      true,
    );

    res.json({
      orderId,
      total: priced.eTransferTotal,
      subtotal: priced.subtotal,
      tax: priced.tax,
      couponSavings: priced.couponSavings,
      credit: 0,
    });
  } catch (error) {
    console.error("server.js: store e-transfer submit failed:", error);
    res.status(500).json({ error: "Could not submit e-transfer order" });
  }
});

app.post(
  "/google-sheets/admin/restock-inventory",
  requireAdmin,
  async (req, res) => {
    try {
      const auth = await sheetsApi.authorize();
      let itemsPurchased = req.body?.itemsPurchased;
      if (req.body?.orderId) {
        const order = await sheetsApi.getOrderDetails(auth, req.body.orderId);
        if (!order) {
          return res.status(404).json({ error: "Order not found" });
        }
        itemsPurchased = parseItemsPurchased(order["Items Purchased"]);
      }
      if (!itemsPurchased || Object.keys(itemsPurchased).length === 0) {
        return res.status(400).json({ error: "No items to restock" });
      }
      await sheetsApi.updateInventory(auth, itemsPurchased, false);
      res.json({ message: "Inventory updated successfully" });
    } catch (error) {
      console.error("server.js: admin restock failed:", error);
      res.status(500).json({ error: "Could not restock inventory" });
    }
  },
);

function parseDateOnly(value) {
  const [year, month, day] = String(value || "")
    .slice(0, 10)
    .split("-")
    .map(Number);
  if (!year || !month || !day) {
    return null;
  }
  return new Date(year, month - 1, day);
}

function formatBookingItemsPurchased(displayName, startDate, endDate) {
  const start = parseDateOnly(startDate);
  const end = parseDateOnly(endDate);
  const nights = Math.ceil((end - start) / (1000 * 60 * 60 * 24));
  const dateFormatter = new Intl.DateTimeFormat("en-CA", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  return `${displayName} — ${dateFormatter.format(start)} to ${dateFormatter.format(end)} (${nights} night${nights !== 1 ? "s" : ""})`;
}

app.post("/google-sheets/log-booking-payment", async (req, res) => {
  try {
    const { propertyId, startDate, endDate, name, email, paymentMethod } =
      req.body || {};
    if (req.body?.items || req.body?.itemsPurchased || req.body?.total) {
      return res.status(400).json({ error: "Invalid booking log payload" });
    }
    if (
      !propertyId ||
      !startDate ||
      !endDate ||
      !String(name || "").trim() ||
      !String(email || "").trim() ||
      !["credit", "etransfer", "none"].includes(paymentMethod)
    ) {
      return res.status(400).json({ error: "Missing booking log fields" });
    }

    const auth = await sheetsApi.authorize();
    const property = await getPropertyById(
      auth,
      sheetsApi.readDataFromSheet,
      propertyId,
    );
    if (!property) {
      return res.status(404).json({ error: "Property not found" });
    }

    const quote = calculateBookingQuote(property, startDate, endDate);
    if (paymentMethod === "none" || !quote.requiresPayment) {
      return res.json({ logged: false });
    }

    const total =
      paymentMethod === "credit" ? quote.creditCardTotal : quote.etransferTotal;
    const orderId = newOrderId();
    const row = [
      new Date().toLocaleDateString("en-CA"),
      String(name).trim(),
      String(email).trim(),
      "",
      formatCurrency(total),
      "N/A",
      formatBookingItemsPurchased(
        property.displayName || propertyId,
        startDate,
        endDate,
      ),
      orderId,
      paymentMethod === "credit" ? "Credit" : "Debit",
    ];

    if (paymentMethod === "etransfer") {
      await sheetsApi.appendData(auth, "Pending-E-Transfers", row);
    }
    await sheetsApi.appendData(auth, "Order-Reports", row);
    res.json({ logged: true, orderId, total });
  } catch (error) {
    console.error("server.js: booking payment log failed:", error);
    res.status(500).json({ error: "Could not log booking payment" });
  }
});

//~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
// IMAGE PROXY (bypasses Drive hotlink restrictions)
//~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~

app.get("/api/image-proxy", async (req, res) => {
  const id = req.query.id;
  if (!id || !/^[a-zA-Z0-9_-]{20,}$/.test(id)) {
    return res.status(400).send("Invalid or missing file id");
  }
  try {
    const driveUrl = `https://drive.google.com/uc?export=view&id=${id}`;
    const response = await fetch(driveUrl, {
      headers: {
        Referer: "",
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
      },
      redirect: "follow",
    });
    if (!response.ok) {
      return res.status(response.status).send("Failed to fetch image");
    }
    const contentType = response.headers.get("content-type") || "image/jpeg";
    const buffer = Buffer.from(await response.arrayBuffer());
    res.setHeader("Content-Type", contentType);
    res.setHeader("Cache-Control", "public, max-age=86400");
    res.send(buffer);
  } catch (error) {
    console.error("Image proxy error:", error);
    res.status(502).send("Proxy error");
  }
});

//~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
//EVENTS
//~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~

app.get("/google-sheets/events", requireAdminForPrivateEvents, async (req, res) => {
  try {
    const auth = await sheetsApi.authorize();
    const data = await sheetsApi.readDataFromSheet(auth, "Events");
    const includePrivate = req.query.includePrivate === "true";
    const events = includePrivate
      ? data || []
      : (data || []).filter(
          (e) =>
            (e.PUBLIC || e.public || "").toString().toLowerCase() === "true",
        );
    res.json(events);
  } catch (error) {
    console.error(
      "server.js: The API returned an error when fetching events: " + error,
    );
    res.status(500).send("Error retrieving events");
  }
});

app.get("/google-sheets/events/:eventName", async (req, res) => {
  try {
    const eventName = decodeURIComponent(req.params.eventName);
    const auth = await sheetsApi.authorize();
    const data = await sheetsApi.readDataFromSheet(auth, "Events");
    const event = (data || []).find(
      (e) => (e.NAME || e.name || "").toString().trim() === eventName,
    );
    const isPublic =
      (event?.PUBLIC || event?.public || "").toString().toLowerCase() ===
      "true";
    if (!event || (!isPublic && !isAdminRequest(req))) {
      return res.status(404).json({ error: "Event not found" });
    }
    res.json(event);
  } catch (error) {
    console.error(
      "server.js: The API returned an error when fetching event: " + error,
    );
    res.status(500).send("Error retrieving event");
  }
});

app.post("/google-sheets/events/create-payment-intent", async (req, res) => {
  try {
    const { eventName } = req.body;
    if (!eventName)
      return res.status(400).json({ error: "eventName required" });
    const auth = await sheetsApi.authorize();
    const data = await sheetsApi.readDataFromSheet(auth, "Events");
    const event = (data || []).find(
      (e) => (e.NAME || e.name || "").toString().trim() === eventName,
    );
    if (!event) return res.status(404).json({ error: "Event not found" });

    // Clean and parse the reservation cost string (e.g., "$30.00")
    let reservationCostRaw =
      event["RESERVATION COST"] || event.reservationCost || "0";
    // Remove everything except digits and dot, then parse as float
    let reservationCostParsed = parseFloat(
      (reservationCostRaw || "").toString().replace(/[^0-9.]/g, ""),
    );

    const reservationCents = Math.round(reservationCostParsed * 100);
    if (isNaN(reservationCents) || reservationCents <= 0)
      return res.status(400).json({ error: "Event has no reservation cost" });

    const paymentIntent = await stripe.paymentIntents.create({
      currency: "CAD",
      amount: reservationCents,
      automatic_payment_methods: { enabled: true },
      metadata: { eventName },
    });
    res.json({ clientSecret: paymentIntent.client_secret });
  } catch (e) {
    console.error(e);
    res.status(400).send({ error: { message: e.message } });
  }
});

app.post("/google-sheets/events/register", async (req, res) => {
  try {
    const {
      eventName,
      name,
      email,
      phone,
      amountPaid,
      dietaryRestrictions,
      paidWith,
    } = req.body;
    if (!eventName || !name || !email)
      return res.status(400).json({ error: "eventName, name, email required" });
    const auth = await sheetsApi.authorize();

    const rowValues = [
      eventName,
      name,
      phone || "",
      email,
      amountPaid,
      paidWith,
      dietaryRestrictions || "",
    ];
    await sheetsApi.appendData(auth, "Event Registration", rowValues);
    const authForEvent = await sheetsApi.authorize();
    const eventsData = await sheetsApi.readDataFromSheet(authForEvent, "Events");
    const event = (eventsData || []).find(
      (e) => (e.NAME || e.name || "").toString().trim() === eventName,
    );
    res.json({
      success: true,
      event,
    });
  } catch (error) {
    console.error("server.js: Error creating event registration:", error);
    res.status(500).send("Error creating registration");
  }
});

app.get(
  "/google-sheets/events/:eventName/registrations",
  requireAdmin,
  async (req, res) => {
  try {
    const eventName = decodeURIComponent(req.params.eventName);
    const auth = await sheetsApi.authorize();
    const data = await sheetsApi.readDataFromSheet(auth, "Event Registration");
    const registrations = (data || []).filter(
      (r) => (r.EVENT || r.event || "").toString().trim() === eventName,
    );
    res.json(registrations);
  } catch (error) {
    console.error("server.js: Error fetching event registrations:", error);
    res.status(500).send("Error retrieving registrations");
  }
});

app.post("/google-sheets/events/create-gratuity-link", requireAdmin, async (req, res) => {
  try {
    const { eventName, name, email } = req.body;
    if (!eventName || !name || !email)
      return res.status(400).json({ error: "eventName, name, email required" });
    const paymentLink = await stripe.paymentLinks.create({
      line_items: [
        {
          price_data: {
            currency: "cad",
            product_data: {
              name: "Gratuity - Event Follow-up",
              description: "Pay what you feel is fair",
            },
            unit_amount: 100,
          },
          quantity: 1,
          adjustable_quantity: { enabled: true, min: 1, max: 100 },
        },
      ],
      metadata: { eventName, registrantEmail: email },
    });
    res.json({ paymentLink: paymentLink.url });
  } catch (e) {
    console.error(e);
    res.status(400).send({ error: { message: e.message } });
  }
});

app.post("/google-sheets/add-event", requireAdmin, async (req, res) => {
  try {
    const eventData = Object.values(req.body);
    const auth = await sheetsApi.authorize();
    await sheetsApi.appendData(auth, "Events", eventData);
    res.status(200).json({ success: true });
  } catch (error) {
    console.error(
      "server.js: The API returned an error when adding an event: " + error,
    );
    res.status(500).send("Error adding event");
  }
});

//~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
//STRIPE
//~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
app.get("/config", (req, res) => {
  res.json({
    publishableKey: process.env.STRIPE_PUBLISHABLE_KEY,
  });
});

app.post("/stripe/create-payment-intent", async (req, res) => {
  try {
    const { amount } = req.body;
    if (!amount || amount < 0) {
      amount = 0;
    }
    const paymentIntent = await stripe.paymentIntents.create({
      currency: "CAD",
      amount: amount,
      automatic_payment_methods: { enabled: true },
    });

    res.send({ clientSecret: paymentIntent.client_secret });
  } catch (e) {
    console.error(e);
    res.status(400).send({ error: { message: e.message } });
  }
});

app.post("/stripe/create-store-payment-intent", async (req, res) => {
  try {
    const auth = await sheetsApi.authorize();
    const storeRows = await sheetsApi.readDataFromSheet(auth, "Store");
    const coupons = await sheetsApi.readDataFromSheet(auth, "Coupons");
    const priced = priceStoreCart({
      items: req.body?.items,
      couponCodes: req.body?.couponCodes,
      storeRows: storeRows || [],
      coupons: coupons || [],
    });
    if (priced.error) {
      return res.status(400).json({ error: priced.error });
    }

    const metadata = { checkoutType: "store" };
    const itemsMetadata = compactMetadataValue(req.body?.items || []);
    const couponMetadata = compactMetadataValue(req.body?.couponCodes || []);
    if (itemsMetadata) metadata.items = itemsMetadata;
    if (couponMetadata) metadata.couponCodes = couponMetadata;

    const paymentIntent = await stripe.paymentIntents.create({
      currency: "CAD",
      amount: priced.amount,
      automatic_payment_methods: { enabled: true },
      metadata,
    });

    res.send({
      clientSecret: paymentIntent.client_secret,
      amount: priced.amount,
    });
  } catch (e) {
    console.error(e);
    res.status(400).send({ error: { message: e.message } });
  }
});

app.post("/stripe/complete-store-card-checkout", async (req, res) => {
  try {
    const { paymentIntentId } = req.body || {};
    if (!paymentIntentId) {
      return res.status(400).json({ error: "paymentIntentId is required" });
    }
    const fields = requireCheckoutFields(req.body || {});
    if (fields.error) {
      return res.status(400).json({ error: fields.error });
    }

    const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);
    if (!paymentIntent || paymentIntent.status !== "succeeded") {
      return res.status(400).json({ error: "Payment has not succeeded" });
    }

    const { auth, priced } = await loadPricedCart(sheetsApi, req.body || {});
    if (priced.error) {
      return res.status(400).json({ error: priced.error });
    }
    if (paymentIntent.amount !== priced.amount) {
      return res.status(400).json({ error: "Payment amount does not match cart" });
    }
    const stock = checkStock(priced.lines);
    if (stock.error) {
      return res.status(400).json({ error: stock.error });
    }

    const orderId = newOrderId();
    const row = buildStoreOrderRow({
      ...req.body,
      items: req.body.items,
      total: priced.total,
      paidWith: "Credit",
      orderId,
    });
    await sheetsApi.appendData(auth, "Order-Reports", row);
    await sheetsApi.updateInventory(
      auth,
      cartItemsToInventoryMap(req.body.items),
      true,
    );

    res.json({
      orderId,
      total: priced.total,
      subtotal: priced.subtotal,
      tax: priced.tax,
      couponSavings: priced.couponSavings,
      credit: priced.credit,
    });
  } catch (error) {
    console.error("server.js: store card checkout failed:", error);
    res.status(500).json({ error: "Could not complete card checkout" });
  }
});

app.get("/stripe/receipt-url/:paymentIntentId", async (req, res) => {
  try {
    const { paymentIntentId } = req.params;
    const paymentIntent = await stripe.paymentIntents.retrieve(
      paymentIntentId,
      {
        expand: ["latest_charge"],
      },
    );
    const charge = paymentIntent.latest_charge;
    const receiptUrl =
      charge && typeof charge === "object" && charge.receipt_url
        ? charge.receipt_url
        : null;
    res.json({ receiptUrl });
  } catch (e) {
    console.error(e);
    res.status(400).send({ error: { message: e.message } });
  }
});

// ICAL CALENDAR INTEGRATION
//~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~

// Function to fetch events from iCal URL and return booking periods
async function getEventsFromICal(icalUrl, startDate, endDate) {
  try {
    const response = await fetch(icalUrl);

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const icalData = await response.text();

    const jcalData = ICAL.parse(icalData);
    const comp = new ICAL.Component(jcalData);
    const vevents = comp.getAllSubcomponents("vevent");

    const bookingPeriods = [];
    const start = new Date(startDate);
    const end = new Date(endDate);

    vevents.forEach((vevent, index) => {
      try {
        const event = new ICAL.Event(vevent);
        const eventStart = event.startDate.toJSDate();
        const eventEnd = event.endDate.toJSDate();

        // Check if event overlaps with our date range
        if (eventStart < end && eventEnd > start) {
          // Create booking period object
          const bookingPeriod = {
            startDate: eventStart.toISOString().split("T")[0],
            endDate: eventEnd.toISOString().split("T")[0],
            source: "ical",
          };

          bookingPeriods.push(bookingPeriod);
        }
      } catch (eventError) {
        console.error(
          `Error processing event ${index + 1}:`,
          eventError.message,
        );
      }
    });

    return bookingPeriods;
  } catch (error) {
    console.error("Error fetching iCal data:", error);
    return [];
  }
}

// Function to get Google Calendar events as booking periods
async function getGoogleCalendarBookingPeriods(calendarId, startDate, endDate) {
  try {
    const cal = await getCalendarClient();

    const events = await cal.events.list({
      calendarId: calendarId,
      timeMin: new Date(startDate).toISOString(),
      timeMax: new Date(
        new Date(endDate).getTime() + 24 * 60 * 60 * 1000,
      ).toISOString(),
      singleEvents: true,
      orderBy: "startTime",
      maxResults: 1000,
    });

    const bookingPeriods = events.data.items
      .filter((e) => e.start.date) // Only all-day events
      .map((e) => {
        const eventStart = new Date(e.start.date);
        const eventEnd = new Date(e.end.date || e.start.date);

        return {
          startDate: eventStart.toISOString().split("T")[0],
          endDate: eventEnd.toISOString().split("T")[0],
          source: "google-calendar",
        };
      });

    return bookingPeriods;
  } catch (error) {
    console.error("Error fetching Google Calendar booking periods:", error);
    return [];
  }
}

// Test endpoint for iCal integration
app.get("/test-ical-dates", async (req, res) => {
  try {
    const { icalUrl, startDate, endDate } = req.query;

    if (!icalUrl) {
      return res.status(400).json({
        error: "icalUrl parameter is required",
        example:
          "/test-ical-dates?icalUrl=https://calendar.google.com/calendar/ical/your-calendar-id/public/basic.ics&startDate=2024-01-01&endDate=2024-01-31",
      });
    }

    // Default to current month if dates not provided
    const defaultStartDate =
      startDate || new Date().toISOString().split("T")[0];
    const defaultEndDate =
      endDate ||
      new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
        .toISOString()
        .split("T")[0];

    const bookingPeriods = await getEventsFromICal(
      icalUrl,
      defaultStartDate,
      defaultEndDate,
    );

    res.json({
      success: true,
      icalUrl: icalUrl,
      dateRange: {
        startDate: defaultStartDate,
        endDate: defaultEndDate,
      },
      bookingPeriods: bookingPeriods,
      totalEvents: bookingPeriods.length,
      message: "iCal data fetched successfully",
    });
  } catch (err) {
    console.error("iCal test error:", err.message);
    res.status(500).json({
      error: err.message,
      details: "Check server logs for more information",
    });
  }
});

// Endpoint to test multiple iCal URLs at once
app.post("/test-multiple-ical", async (req, res) => {
  try {
    const { icalUrls, startDate, endDate } = req.body;

    if (!icalUrls || !Array.isArray(icalUrls) || icalUrls.length === 0) {
      return res.status(400).json({
        error: "icalUrls array is required",
        example: {
          icalUrls: ["https://calendar1.ics", "https://calendar2.ics"],
          startDate: "2024-01-01",
          endDate: "2024-01-31",
        },
      });
    }

    const defaultStartDate =
      startDate || new Date().toISOString().split("T")[0];
    const defaultEndDate =
      endDate ||
      new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
        .toISOString()
        .split("T")[0];

    const results = [];
    let allBookingPeriods = [];

    for (let i = 0; i < icalUrls.length; i++) {
      const icalUrl = icalUrls[i];

      const bookingPeriods = await getEventsFromICal(
        icalUrl,
        defaultStartDate,
        defaultEndDate,
      );

      results.push({
        url: icalUrl,
        bookingPeriods: bookingPeriods,
        eventCount: bookingPeriods.length,
      });

      allBookingPeriods = [...allBookingPeriods, ...bookingPeriods];
    }

    res.json({
      success: true,
      dateRange: {
        startDate: defaultStartDate,
        endDate: defaultEndDate,
      },
      calendars: results,
      combinedBookingPeriods: allBookingPeriods,
      totalUniqueEvents: allBookingPeriods.length,
      message: "Multiple iCal URLs processed successfully",
    });
  } catch (err) {
    console.error("Multiple iCal test error:", err.message);
    res.status(500).json({
      error: err.message,
      details: "Check server logs for more information",
    });
  }
});

// Production endpoint for iCal integration (used by frontend)
app.get("/get-ical-dates", async (req, res) => {
  try {
    const { icalUrl, startDate, endDate } = req.query;

    if (!icalUrl) {
      return res.status(400).json({
        error: "icalUrl parameter is required",
      });
    }

    // Default to current month if dates not provided
    const defaultStartDate =
      startDate || new Date().toISOString().split("T")[0];
    const defaultEndDate =
      endDate ||
      new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
        .toISOString()
        .split("T")[0];

    const bookingPeriods = await getEventsFromICal(
      icalUrl,
      defaultStartDate,
      defaultEndDate,
    );

    res.json({
      success: true,
      icalUrl: icalUrl,
      dateRange: {
        startDate: defaultStartDate,
        endDate: defaultEndDate,
      },
      bookingPeriods: bookingPeriods,
      totalEvents: bookingPeriods.length,
      message: "iCal data fetched successfully",
    });
  } catch (err) {
    console.error("iCal fetch error:", err.message);
    res.status(500).json({
      error: err.message,
      details: "Check server logs for more information",
    });
  }
});

//MARK: GC
// Load service account credentials from environment variable
let calendarClient = null;
let calendar = null;

async function getCalendarClient() {
  if (!calendarClient) {
    // Try base64 encoded version first, then fall back to direct JSON
    let serviceAccountJson =
      process.env.GOOGLE_SERVICE_ACCOUNT_B64 ||
      process.env.GOOGLE_SERVICE_ACCOUNT;
    if (!serviceAccountJson) {
      throw new Error(
        "GOOGLE_SERVICE_ACCOUNT or GOOGLE_SERVICE_ACCOUNT_B64 environment variable is not set. Please set it with your service account JSON.",
      );
    }

    let serviceAccount;
    try {
      // Check if it's base64 encoded
      if (process.env.GOOGLE_SERVICE_ACCOUNT_B64) {
        const jsonString = Buffer.from(serviceAccountJson, "base64").toString(
          "utf8",
        );
        serviceAccount = JSON.parse(jsonString);
      } else {
        serviceAccount = JSON.parse(serviceAccountJson);
      }
    } catch (error) {
      console.error("Failed to parse calendar service account:", error.message);
      throw error;
    }

    const auth = new google.auth.JWT(
      serviceAccount.client_email,
      null,
      serviceAccount.private_key,
      ["https://www.googleapis.com/auth/calendar"],
    );

    calendarClient = auth;
    calendar = google.calendar({ version: "v3", auth });
  }

  // Ensure we're authenticated
  await calendarClient.authorize();
  return calendar;
}

// Example: calendarId can be hardcoded or passed as query param for MVP
const CALENDAR_ID = process.env.GOOGLE_CALENDAR_ID || "primary"; // Replace with your calendar ID

// Test calendar connection and list available calendars
app.get("/test-calendar", async (req, res) => {
  try {
    const cal = await getCalendarClient();

    // List available calendars
    const calendarList = await cal.calendarList.list();

    res.json({
      success: true,
      availableCalendars: calendarList.data.items.map((c) => ({
        id: c.id,
        summary: c.summary,
        accessRole: c.accessRole,
      })),
      currentCalendarId: CALENDAR_ID,
      environmentCalendarId: process.env.GOOGLE_CALENDAR_ID,
    });
  } catch (err) {
    console.error("Calendar test error:", err.message);
    console.error("Full error details:", err);
    res.status(500).json({
      error: err.message,
      details: "Check server logs for more information",
    });
  }
});

// Check if a date is available (no all-day event exists)
app.get("/check-availability", async (req, res) => {
  try {
    const { date, startDate, endDate, calendarId, availabilityType } =
      req.query;

    // Log the calendar ID being used
    const targetCalendarId = calendarId || CALENDAR_ID;

    // If startDate and endDate are provided, return all booking periods in range
    if (startDate && endDate) {
      try {
        const bookingPeriods = await getGoogleCalendarBookingPeriods(
          targetCalendarId,
          startDate,
          endDate,
        );

        res.json({ bookingPeriods });
        return;
      } catch (calendarError) {
        console.error("Calendar API specific error:", calendarError);
        if (calendarError.code === 404) {
          return res.status(404).json({
            error:
              "Calendar not found. Please check the calendar ID and ensure the service account has access.",
            calendarId: targetCalendarId,
            serviceAccountEmail: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
          });
        }
        throw calendarError;
      }
    }

    // Single date check
    if (!date) return res.status(400).json({ error: "Missing date" });

    try {
      const cal = await getCalendarClient();
      const events = await cal.events.list({
        calendarId: targetCalendarId,
        timeMin: new Date(date).toISOString(),
        timeMax: new Date(
          new Date(date).getTime() + 24 * 60 * 60 * 1000,
        ).toISOString(),
        singleEvents: true,
        orderBy: "startTime",
      });
      const taken = events.data.items.some((e) => e.start.date === date);
      //TODO: use hide the serviceAccountEmail
      res.json({ available: !taken });
    } catch (calendarError) {
      console.error("Calendar API specific error:", calendarError);
      if (calendarError.code === 404) {
        return res.status(404).json({
          error:
            "Calendar not found. Please check the calendar ID and ensure the service account has access.",
          calendarId: targetCalendarId,
          serviceAccountEmail:
            "maple-grove-test@maplegrove-407411.iam.gserviceaccount.com",
        });
      }
      throw calendarError;
    }
  } catch (err) {
    console.error("Calendar API error:", err.message);
    console.error("Full error details:", err);
    res.status(500).json({
      error: err.message,
      details: "Check server logs for more information",
    });
  }
});
// Book a date range (insert all-day event if free)
app.post("/book", async (req, res) => {
  try {
    const { date, name, email, calendarId, endDate, propertyId } = req.body;
    if (!date || !name || !email)
      return res.status(400).json({ error: "Missing fields" });

    const auth = await sheetsApi.authorize();
    const bookingBounds = await getResolvedBookingBounds(
      auth,
      sheetsApi.readDataFromSheet,
      propertyId,
    );

    // Validate booking duration if endDate is provided
    if (endDate) {
      const startDate = new Date(date);
      const bookingEndDate = new Date(endDate);
      const daysDifference = Math.ceil(
        (bookingEndDate - startDate) / (1000 * 60 * 60 * 24),
      );

      if (daysDifference > bookingBounds.MAX_BOOKING_DURATION) {
        return res.status(400).json({
          error: `Booking duration cannot exceed ${bookingBounds.MAX_BOOKING_DURATION} days`,
          maxDuration: bookingBounds.MAX_BOOKING_DURATION,
        });
      }
    }

    // Validate future booking limit
    const today = new Date();
    const bookingDate = new Date(date);
    const daysInFuture = Math.ceil(
      (bookingDate - today) / (1000 * 60 * 60 * 24),
    );

    if (daysInFuture > bookingBounds.MAX_FUTURE_DAYS) {
      return res.status(400).json({
        error: `Cannot book more than ${bookingBounds.MAX_FUTURE_DAYS} days in advance`,
        maxFutureDays: bookingBounds.MAX_FUTURE_DAYS,
      });
    }

    const cal = await getCalendarClient();

    // For multi-day bookings, check availability for the entire range
    if (endDate) {
      const startDate = new Date(date);
      const bookingEndDate = new Date(endDate);

      // Check if any dates in the range are already booked
      const events = await cal.events.list({
        calendarId: calendarId || CALENDAR_ID,
        timeMin: startDate.toISOString(),
        timeMax: new Date(
          bookingEndDate.getTime() + 24 * 60 * 60 * 1000,
        ).toISOString(),
        singleEvents: true,
        orderBy: "startTime",
      });

      // Check if any dates in our range are already booked
      const bookedDates = events.data.items
        .filter((e) => e.start.date)
        .flatMap((e) => {
          const eventStart = new Date(e.start.date);
          const eventEnd = new Date(e.end.date || e.start.date);
          const dates = [];

          let currentDate = new Date(eventStart);
          while (currentDate < eventEnd) {
            dates.push(currentDate.toISOString().split("T")[0]);
            currentDate.setDate(currentDate.getDate() + 1);
          }
          return dates;
        });

      // Check if any of our booking dates are already taken
      let currentCheckDate = new Date(startDate);
      while (currentCheckDate < bookingEndDate) {
        const dateStr = currentCheckDate.toISOString().split("T")[0];
        if (bookedDates.includes(dateStr)) {
          return res.json({
            success: false,
            message: `Date ${dateStr} is already booked`,
          });
        }
        currentCheckDate.setDate(currentCheckDate.getDate() + 1);
      }

      // Create single multi-day event (excludes checkout day)
      await cal.events.insert({
        calendarId: calendarId || CALENDAR_ID,
        requestBody: {
          summary: `Booking: ${name}`,
          description: `Booked by ${name} (${email})`,
          start: { date },
          end: { date: endDate }, // Google Calendar end dates are exclusive
        },
      });
    } else {
      // Single day booking
      const events = await cal.events.list({
        calendarId: calendarId || CALENDAR_ID,
        timeMin: new Date(date).toISOString(),
        timeMax: new Date(
          new Date(date).getTime() + 24 * 60 * 60 * 1000,
        ).toISOString(),
        singleEvents: true,
        orderBy: "startTime",
      });
      const taken = events.data.items.some((e) => e.start.date === date);
      if (taken) return res.json({ success: false, message: "Already taken" });

      await cal.events.insert({
        calendarId: calendarId || CALENDAR_ID,
        requestBody: {
          summary: `Booking: ${name}`,
          description: `Booked by ${name} (${email})`,
          start: { date },
          end: { date: date },
        },
      });
    }

    res.json({ success: true, message: "Booked" });
  } catch (err) {
    console.error("Booking error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

if (require.main === module) {
  app.listen(port, () => console.log(`Node server listening at ${port}`));
}

module.exports = app;
