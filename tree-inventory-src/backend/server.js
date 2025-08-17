const express = require("express");
const process = require("process");
const {
  authorize,
  readStore,
  readDataFromSheet,
  getOrderDetails,
  updateInventory,
  appendData,
  confirmOrders,
  removeOrder,
} = require("./utility/GoogleSheetsAPI");
const app = express();
const cors = require("cors");
app.use(express.json());
const port = process.env.PORT || 8080;
const env = require("dotenv").config({ path: "../.env" });
const stripe = require("stripe")(process.env.STRIPE_SECRET_KEY);

const { google } = require("googleapis");
const path = require("path");
const fs = require("fs");
// const corsOptions = {
//   origin: [
//     "https://maplegrovepermaculture.com",
//     "https://maple-grove-permaculture-jqm8i27p9-owenlee-dev.vercel.app/",
//   ],
//   optionsSuccessStatus: 200,
// };

//prod
// app.use(cors( corsOptions));

//dev
app.use(cors());

//GOOGLE SHEETS
//~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~

app.get("/about", (req, res) => {
  res.json({ apiKey: process.env.GOOGLE_MAPS_API_KEY });
});

app.get("/google-sheets/store-data", async (req, res) => {
  try {
    //error in authorize
    const auth = await authorize();
    const data = await readStore(auth, "Store");
    res.json(data);
  } catch (error) {
    console.error(
      "server.js: The API returned an error while fetching store data: " + error
    );
    res.status(500).send("Error retrieving data");
  }
});
app.get("/google-sheets/pickup-locations", async (req, res) => {
  try {
    const auth = await authorize();
    const data = await readDataFromSheet(auth, "Pickup-Locations");
    res.json(data);
  } catch (error) {
    console.error(
      "server.js: The API returned an error when fetching pickup locations: " +
        error
    );
    res.status(500).send("Error retrieving pickup locations");
  }
});

app.post("/google-sheets/get-order-details", async (req, res) => {
  try {
    const orderID = req.body.orderID;
    if (!orderID) {
      return res.status(400).send("OrderID is required");
    }

    const auth = await authorize();
    const orderDetails = await getOrderDetails(auth, orderID);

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

app.get("/google-sheets/pending-etransfers", async (req, res) => {
  try {
    const auth = await authorize();
    const data = await readDataFromSheet(auth, "Pending-E-Transfers");
    res.json(data);
  } catch (error) {
    console.error(
      "server.js: The API returned an error when fetching pending etransfers: " +
        error
    );
    res.status(500).send("Error retrieving pickup locations");
  }
});

app.get("/google-sheets/valid-coupons", async (req, res) => {
  try {
    const auth = await authorize();
    const data = await readDataFromSheet(auth, "Coupons");
    res.json(data);
  } catch (error) {
    console.error(
      "server.js: The API returned an error when fetching pending etransfers: " +
        error
    );
    res.status(500).send("Error retrieving valid coupons ");
  }
});

app.post("/google-sheets/add-coupon", async (req, res) => {
  try {
    const auth = await authorize();
    await appendData(auth, "Coupons", Object.values(req.body));
  } catch (error) {
    console.error(
      "server.js: The API returned an error when adding a coupon: " + error
    );
    res.status(500).send("Error retrieving pickup locations");
  }
});

app.post("/google-sheets/confirm-orders", async (req, res) => {
  try {
    const auth = await authorize();
    await confirmOrders(auth, "Pending-E-Transfers", req.body);
    res.status(200).json({ message: "Orders confirmed successfully." });
  } catch (error) {
    console.error(
      "server.js: The API returned an error when confirming etransfer orders: " +
        error
    );
  }
});

app.post("/google-sheets/remove-order", async (req, res) => {
  try {
    const auth = await authorize();
    await removeOrder(auth, "Pending-E-Transfers", req.body.orderID);
    res.status(200).json({ message: "Order Removed Successfully." });
  } catch (error) {
    console.error(
      "server.js: The API returned an error when removing an order: " + error
    );
  }
});

app.post("/google-sheets/add-report", async (req, res) => {
  try {
    const reportData = Object.values(req.body);
    const auth = await authorize();
    await appendData(auth, "Order-Reports", reportData);
    res.json(data);
  } catch (error) {
    console.error(
      "server.js: The API returned an error when adding a report: " + error
    );
    res.status(500).send("Error retrieving report data");
  }
});

app.post("/google-sheets/update-inventory", async (req, res) => {
  try {
    const itemsPurchased = req.body.itemsPurchased;
    const reduceInventory = req.body.reduceInventory;

    if (!itemsPurchased || reduceInventory === undefined) {
      return res.status(400).send("Missing required parameters");
    }

    const auth = await authorize();
    await updateInventory(auth, itemsPurchased, reduceInventory);

    res.json({ message: "Inventory updated successfully" });
  } catch (error) {
    console.error("Error:", error);
    res.status(500).send("Internal Server Error");
  }
});

app.post("/google-sheets/add-pending-etransfer", async (req, res) => {
  try {
    const reportData = Object.values(req.body);
    const auth = await authorize();
    await appendData(auth, "Pending-E-Transfers", reportData);
  } catch (error) {
    console.error(
      "server.js: The API returned an error when adding a pending E-transfer: " +
        error
    );
    res.status(500).send("Error retrieving report data");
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

//MARK: GC
// Load service account credentials (user must provide this file)
const SERVICE_ACCOUNT_PATH = path.join(
  __dirname,
  "utility",
  "service-account.json"
);
let calendarClient = null;
let calendar = null;

async function getCalendarClient() {
  if (!calendarClient) {
    if (!fs.existsSync(SERVICE_ACCOUNT_PATH)) {
      throw new Error(
        "Missing service-account.json in backend/utility. Download from Google Cloud Console."
      );
    }

    const serviceAccount = JSON.parse(
      fs.readFileSync(SERVICE_ACCOUNT_PATH, "utf8")
    );
    const auth = new google.auth.JWT(
      serviceAccount.client_email,
      null,
      serviceAccount.private_key,
      ["https://www.googleapis.com/auth/calendar"]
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
app.get("/api/test-calendar", async (req, res) => {
  try {
    console.log("Testing calendar connection...");
    const cal = await getCalendarClient();
    console.log("Calendar client created successfully");

    // List available calendars
    const calendarList = await cal.calendarList.list();
    console.log(
      "Available calendars:",
      calendarList.data.items.map((c) => ({
        id: c.id,
        summary: c.summary,
        accessRole: c.accessRole,
      }))
    );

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
app.get("/api/check-availability", async (req, res) => {
  try {
    const { date, startDate, endDate, calendarId } = req.query;
    console.log("Received query params:", {
      date,
      startDate,
      endDate,
      calendarId,
    });

    // Log the calendar ID being used
    const targetCalendarId = calendarId || CALENDAR_ID;
    console.log("Using calendar ID:", targetCalendarId);
    console.log(
      "Environment GOOGLE_CALENDAR_ID:",
      process.env.GOOGLE_CALENDAR_ID
    );

    // If startDate and endDate are provided, return all booked dates in range
    if (startDate && endDate) {
      console.log(
        "Loading booked dates from:",
        startDate,
        "to:",
        endDate,
        "calendar:",
        targetCalendarId
      );

      try {
        const cal = await getCalendarClient();
        console.log("Calendar client created successfully");

        const events = await cal.events.list({
          calendarId: targetCalendarId,
          timeMin: new Date(startDate).toISOString(),
          timeMax: new Date(
            new Date(endDate).getTime() + 24 * 60 * 60 * 1000
          ).toISOString(),
          singleEvents: true,
          orderBy: "startTime",
          maxResults: 1000,
        });
        console.log("Found", events.data.items.length, "events in date range");
        const bookedDates = events.data.items
          .filter((e) => e.start.date) // Only all-day events
          .map((e) => e.start.date);

        console.log("Found booked dates:", bookedDates);
        res.json({ bookedDates });
        return;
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
    }

    // Single date check
    if (!date) return res.status(400).json({ error: "Missing date" });
    console.log(
      "Checking availability for date:",
      date,
      "calendar:",
      targetCalendarId
    );

    try {
      const cal = await getCalendarClient();
      const events = await cal.events.list({
        calendarId: targetCalendarId,
        timeMin: new Date(date).toISOString(),
        timeMax: new Date(
          new Date(date).getTime() + 24 * 60 * 60 * 1000
        ).toISOString(),
        singleEvents: true,
        orderBy: "startTime",
      });
      console.log("Found events:", events.data.items.length);
      const taken = events.data.items.some((e) => e.start.date === date);
      console.log("Date taken:", taken);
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
// Book a date (insert all-day event if free)
app.post("/api/book", async (req, res) => {
  try {
    const { date, name, email, calendarId } = req.body;
    console.log("Booking request:", {
      date,
      name,
      email,
      calendarId: calendarId || CALENDAR_ID,
    });
    if (!date || !name || !email)
      return res.status(400).json({ error: "Missing fields" });
    const cal = await getCalendarClient();
    // Check availability first
    const events = await cal.events.list({
      calendarId: calendarId || CALENDAR_ID,
      timeMin: new Date(date).toISOString(),
      timeMax: new Date(
        new Date(date).getTime() + 24 * 60 * 60 * 1000
      ).toISOString(),
      singleEvents: true,
      orderBy: "startTime",
    });
    const taken = events.data.items.some((e) => e.start.date === date);
    if (taken) return res.json({ success: false, message: "Already taken" });
    // Insert all-day event
    console.log("Inserting booking event...");
    await cal.events.insert({
      calendarId: calendarId || CALENDAR_ID,
      requestBody: {
        summary: `Booking: ${name}`,
        description: `Booked by ${name} (${email})`,
        start: { date },
        end: { date: date },
      },
    });
    console.log("Booking successful");
    res.json({ success: true, message: "Booked" });
  } catch (err) {
    console.error("Booking error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

app.listen(port, () => console.log(`Node server listening at ${port}`));
