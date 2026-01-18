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
const env = require("dotenv").config();
const stripe = require("stripe")(process.env.STRIPE_SECRET_KEY);

const { google } = require("googleapis");
const path = require("path");
const fs = require("fs");
const ICAL = require("ical.js");

// BOOKING BOUNDS CONFIGURATION
// These variables control booking limits and can be made configurable later
const BOOKING_BOUNDS = {
  MAX_FUTURE_DAYS: 60, // Maximum days in the future users can book (2 weeks)
  MAX_BOOKING_DURATION: 5, // Maximum consecutive days that can be booked at once
};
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
    res.json(data || []);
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
    res.json(data || []);
  } catch (error) {
    console.error(
      "server.js: The API returned an error when fetching pending etransfers: " +
        error
    );
    res.status(500).send("Error retrieving pending etransfers");
  }
});

app.get("/google-sheets/admin-booking-bounds", async (req, res) => {
  try {
    const auth = await authorize();
    const data = await readDataFromSheet(auth, "Admin");
    res.json(data || []);
  } catch (error) {
    console.error(
      "server.js: The API returned an error when fetching admin booking bounds: " +
        error
    );
    res.status(500).send("Error retrieving admin booking bounds");
  }
});

app.get("/google-sheets/valid-coupons", async (req, res) => {
  try {
    const auth = await authorize();
    const data = await readDataFromSheet(auth, "Coupons");
    res.json(data || []);
  } catch (error) {
    console.error(
      "server.js: The API returned an error when fetching valid coupons: " +
        error
    );
    res.status(500).send("Error retrieving valid coupons");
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
    res.json(reportData);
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

// Get booking bounds configuration
app.get("/booking-bounds", (req, res) => {
  res.json(BOOKING_BOUNDS);
});

// ICAL CALENDAR INTEGRATION
//~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~

// Function to fetch events from iCal URL
async function getEventsFromICal(icalUrl, startDate, endDate) {
  try {
    console.log(`Fetching iCal data from: ${icalUrl}`);
    const response = await fetch(icalUrl);

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const icalData = await response.text();
    console.log(`iCal data length: ${icalData.length} characters`);

    const jcalData = ICAL.parse(icalData);
    const comp = new ICAL.Component(jcalData);
    const vevents = comp.getAllSubcomponents("vevent");

    console.log(`Found ${vevents.length} events in iCal data`);

    const events = [];
    const start = new Date(startDate);
    const end = new Date(endDate);

    vevents.forEach((vevent, index) => {
      try {
        const event = new ICAL.Event(vevent);
        const eventStart = event.startDate.toJSDate();
        const eventEnd = event.endDate.toJSDate();
        const summary = event.summary || "No title";

        console.log(
          `Event ${index + 1}: ${summary} (${
            eventStart.toISOString().split("T")[0]
          } to ${eventEnd.toISOString().split("T")[0]})`
        );

        // Check if event overlaps with our date range
        if (eventStart < end && eventEnd > start) {
          // Add all dates in the event range
          let currentDate = new Date(eventStart);
          while (currentDate < eventEnd) {
            const dateStr = currentDate.toISOString().split("T")[0];
            events.push(dateStr);
            currentDate.setDate(currentDate.getDate() + 1);
          }
        }
      } catch (eventError) {
        console.error(
          `Error processing event ${index + 1}:`,
          eventError.message
        );
      }
    });
    // Remove duplicates and sort
    const uniqueEvents = [...new Set(events)].sort();
    console.log(
      `Returning ${uniqueEvents.length} unique booked dates from iCal`
    );

    return uniqueEvents;
  } catch (error) {
    console.error("Error fetching iCal data:", error);
    return [];
  }
}

// Test endpoint for iCal integration
app.get("/get-ical-dates", async (req, res) => {
  try {
    const { icalUrl, startDate, endDate } = req.query;

    if (!icalUrl) {
      return res.status(400).json({
        error: "icalUrl parameter is required",
        example:
          "/get-ical-dates?icalUrl=https://calendar.google.com/calendar/ical/your-calendar-id/public/basic.ics&startDate=2024-01-01&endDate=2024-01-31",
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

    console.log(`Testing iCal URL: ${icalUrl}`);
    console.log(`Date range: ${defaultStartDate} to ${defaultEndDate}`);

    const events = await getEventsFromICal(
      icalUrl,
      defaultStartDate,
      defaultEndDate
    );

    res.json({
      success: true,
      icalUrl: icalUrl,
      dateRange: {
        startDate: defaultStartDate,
        endDate: defaultEndDate,
      },
      bookedDates: events,
      totalEvents: events.length,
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

    console.log(`Testing ${icalUrls.length} iCal URLs`);

    const results = [];
    let allBookedDates = [];

    for (let i = 0; i < icalUrls.length; i++) {
      const icalUrl = icalUrls[i];
      console.log(
        `\nProcessing calendar ${i + 1}/${icalUrls.length}: ${icalUrl}`
      );

      const events = await getEventsFromICal(
        icalUrl,
        defaultStartDate,
        defaultEndDate
      );

      results.push({
        url: icalUrl,
        bookedDates: events,
        eventCount: events.length,
      });

      allBookedDates = [...allBookedDates, ...events];
    }

    // Remove duplicates
    const uniqueBookedDates = [...new Set(allBookedDates)].sort();

    res.json({
      success: true,
      dateRange: {
        startDate: defaultStartDate,
        endDate: defaultEndDate,
      },
      calendars: results,
      combinedBookedDates: uniqueBookedDates,
      totalUniqueEvents: uniqueBookedDates.length,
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

    console.log(`Fetching iCal dates from: ${icalUrl}`);
    console.log(`Date range: ${defaultStartDate} to ${defaultEndDate}`);

    const events = await getEventsFromICal(
      icalUrl,
      defaultStartDate,
      defaultEndDate
    );

    res.json({
      success: true,
      icalUrl: icalUrl,
      dateRange: {
        startDate: defaultStartDate,
        endDate: defaultEndDate,
      },
      bookedDates: events,
      totalEvents: events.length,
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

// const googleServiceAccount = {
//   type: "service_account",
//   project_id: "maplegrove-407411",
//   private_key_id: process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY_ID,
//   private_key: process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY,
//   client_email: process.env.GOOGLE_SERVICE_ACCOUNT_CLIENT_EMAIL,
//   client_id: process.env.GOOGLE_SERVICE_ACCOUNT_CLIENT_ID,
//   auth_uri: "https://accounts.google.com/o/oauth2/auth",
//   token_uri: "https://oauth2.googleapis.com/token",
//   auth_provider_x509_cert_url: "https://www.googleapis.com/oauth2/v1/certs",
//   client_x509_cert_url:
//     "https://www.googleapis.com/robot/v1/metadata/x509/maple-grove-test%40maplegrove-407411.iam.gserviceaccount.com",
//   universe_domain: "googleapis.com",
// };
// console.log("\n+++++++++++++++\nGOOGLE SERVICE ACCOUNT:", googleServiceAccount);

// const googleCredentials = {
//   web: {
//     client_id: process.env.GOOGLE_CREDENTIAL_CLIENT_ID,
//     project_id: process.env.GOOGLE_CREDENTIAL_PROJECT_ID,
//     auth_uri: "https://accounts.google.com/o/oauth2/auth",
//     token_uri: "https://oauth2.googleapis.com/token",
//     auth_provider_x509_cert_url: "https://www.googleapis.com/oauth2/v1/certs",
//     client_secret: process.env.GOOGLE_CREDENTIAL_SERVICE_CLIENT_SECRET,
//     redirect_uris: ["http://localhost:3001/oauth2callback"],
//   },
// };

// const googleToken = {
//   type: "authorized_user",
//   client_id: process.env.GOOGLE_TOKEN_CLIENT_ID,
//   client_secret: process.env.GOOGLE_TOKEN_CLIENT_SECRET,
//   refresh_token:
//     "1//05-0YrqV5VolnCgYIARAAGAUSNwF-L9Ira4qVaF4gFpY7Jr4CUxdmw9jbSMMfb2kBu_3gRKtQ_TpY3SNYncywkzoimTsJJhOmKds",
// };

async function getCalendarClient() {
  if (!calendarClient) {  
    // Try base64 encoded version first, then fall back to direct JSON
    let serviceAccountJson =
      process.env.GOOGLE_SERVICE_ACCOUNT_B64 ||
      process.env.GOOGLE_SERVICE_ACCOUNT;
    if (!serviceAccountJson) {
      throw new Error(
        "GOOGLE_SERVICE_ACCOUNT or GOOGLE_SERVICE_ACCOUNT_B64 environment variable is not set. Please set it with your service account JSON."
      );
    }

    let serviceAccount;
    try {
      // Check if it's base64 encoded
      if (process.env.GOOGLE_SERVICE_ACCOUNT_B64) {
        console.log("Using base64 encoded service account for calendar");
        const jsonString = Buffer.from(serviceAccountJson, "base64").toString(
          "utf8"
        );
        serviceAccount = JSON.parse(jsonString);
      } else {
        console.log("Using direct JSON service account for calendar");
        serviceAccount = JSON.parse(serviceAccountJson);
      }
      console.log("Calendar service account loaded successfully");
    } catch (error) {
      console.error("Failed to parse calendar service account:", error.message);
      throw error;
    }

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

    // If startDate and endDate are provided, return availability based on type
    if (startDate && endDate) {
      try {
        const cal = await getCalendarClient();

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
        const bookedDates = events.data.items
          .filter((e) => e.start.date) // Only all-day events
          .flatMap((e) => {
            // For multi-day events, expand to all dates in the range
            const startDate = new Date(e.start.date);
            const endDate = new Date(e.end.date || e.start.date);
            const dates = [];

            // If it's a single day event (start and end are the same)
            if (e.start.date === e.end.date) {
              return [e.start.date];
            }

            // For multi-day events, generate all dates in the range
            // Note: Google Calendar end dates are exclusive, so we don't include the end date
            // This means if someone books Saturday to Sunday, only Saturday is blocked
            let currentDate = new Date(startDate);
            while (currentDate < endDate) {
              dates.push(currentDate.toISOString().split("T")[0]);
              currentDate.setDate(currentDate.getDate() + 1);
            }

            return dates;
          });

        // Parse events to identify check-in, check-out, and occupied days
        const checkInDays = [];
        const checkOutDays = [];
        const occupiedDays = [...bookedDates]; // All booked dates are occupied

        if (events.data.items && events.data.items.length > 0) {
          // Google Calendar events available
          events.data.items
            .filter((e) => e.start.date)
            .forEach((e) => {
              const startDate = e.start.date;
              const endDate = e.end.date || e.start.date;

              // Check-in day is always the start date
              checkInDays.push(startDate);

              // Check-out day is the end date (exclusive in Google Calendar)
              checkOutDays.push(endDate);

              console.log(
                `Event: ${startDate} to ${endDate} (check-in: ${startDate}, check-out: ${endDate})`
              );
            });
        } else {
          // No Google Calendar events, infer from booked dates
          // For iCal data, we need to analyze the pattern
          // This is a simplified approach - assume each booked date is a check-in day
          // and the next day is check-out day
          bookedDates.forEach((date) => {
            checkInDays.push(date);
            // For single-day events, check-out is next day
            const nextDay = new Date(date);
            nextDay.setDate(nextDay.getDate() + 1);
            checkOutDays.push(nextDay.toISOString().split("T")[0]);
          });
        }

        console.log("Check-in days:", checkInDays);
        console.log("Check-out days:", checkOutDays);
        console.log("Occupied days:", occupiedDays);

        // Calculate blocked dates for each state
        // State 1 (Check-in): Block all occupied days EXCEPT check-out days
        const checkInBlocked = occupiedDays.filter(
          (date) => !checkOutDays.includes(date)
        );

        // State 2 (Check-out): Block all occupied days EXCEPT check-in days
        const checkOutBlocked = occupiedDays.filter(
          (date) => !checkInDays.includes(date)
        );

        // Debug logging
        console.log("=== AVAILABILITY DEBUG ===");
        console.log("Booked dates:", bookedDates);
        console.log("Check-in days:", checkInDays);
        console.log("Check-in blocked:", checkInBlocked);
        console.log("Check-out blocked:", checkOutBlocked);

        // Handle different availability types
        if (availabilityType === "checkin") {
          return res.json({
            bookedDates,
            checkInBlocked: checkInBlocked, // Dates blocked for check-in
            message: "Check-in availability data",
          });
        }

        if (availabilityType === "checkout") {
          return res.json({
            bookedDates,
            checkOutBlocked: checkOutBlocked, // Dates blocked for check-out
            message: "Check-out availability data",
          });
        }

        // Default: return both check-in and check-out availability
        return res.json({
          bookedDates,
          checkInBlocked: checkInBlocked, // Dates blocked for check-in
          checkOutBlocked: checkOutBlocked, // Dates blocked for check-out
          message: "Full availability data",
        });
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
          new Date(date).getTime() + 24 * 60 * 60 * 1000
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
    const { date, name, email, calendarId, endDate } = req.body;
    if (!date || !name || !email)
      return res.status(400).json({ error: "Missing fields" });

    // Validate booking duration if endDate is provided
    if (endDate) {
      const startDate = new Date(date);
      const bookingEndDate = new Date(endDate);
      const daysDifference = Math.ceil(
        (bookingEndDate - startDate) / (1000 * 60 * 60 * 24)
      );

      if (daysDifference > BOOKING_BOUNDS.MAX_BOOKING_DURATION) {
        return res.status(400).json({
          error: `Booking duration cannot exceed ${BOOKING_BOUNDS.MAX_BOOKING_DURATION} days`,
          maxDuration: BOOKING_BOUNDS.MAX_BOOKING_DURATION,
        });
      }
    }

    // Validate future booking limit
    const today = new Date();
    const bookingDate = new Date(date);
    const daysInFuture = Math.ceil(
      (bookingDate - today) / (1000 * 60 * 60 * 24)
    );

    if (daysInFuture > BOOKING_BOUNDS.MAX_FUTURE_DAYS) {
      return res.status(400).json({
        error: `Cannot book more than ${BOOKING_BOUNDS.MAX_FUTURE_DAYS} days in advance`,
        maxFutureDays: BOOKING_BOUNDS.MAX_FUTURE_DAYS,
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
          bookingEndDate.getTime() + 24 * 60 * 60 * 1000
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
          new Date(date).getTime() + 24 * 60 * 60 * 1000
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

app.listen(port, () => console.log(`Node server listening at ${port}`));
