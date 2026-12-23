const { before, beforeEach, describe, test } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");

process.env.NODE_ENV = "test";
process.env.ADMIN_USERNAME = "farm-admin";
process.env.ADMIN_PASSWORD = "correct-horse";
process.env.SESSION_SECRET = "test-session-secret";
process.env.STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY || "sk_test_dummy";

const sheetsApi = require("./utility/GoogleSheetsAPI");
const stripeClient = require("./utility/stripeClient");

const storeRows = [
  {
    Variety: "Liberty",
    Price: "20.00",
    Inventory: "4",
    Size: "Whip 1M +",
  },
  {
    Variety: "Liberty",
    Price: "35.00",
    Inventory: "2",
    Size: "2M +",
  },
];

const coupons = [
  {
    CODE: "LIBERTY5",
    "WHEN BUYING": "Liberty",
    "DOLLARS SAVED": "5",
    DESCRIPTION: "Liberty sale",
    ADVERTISED: "TRUE",
  },
];

const checkoutFields = {
  name: "Pat",
  email: "pat@example.com",
  phone: "9025550100",
  pickupLocation: "Farm",
  items: [{ title: "Liberty", size: "Whip 1M +", quantity: 1 }],
  couponCodes: [],
};

let appended;
let inventoryUpdates;
let lastRetrievedId;
let retrieveResult;

function stubSheets() {
  appended = [];
  inventoryUpdates = [];
  sheetsApi.authorize = async () => ({});
  sheetsApi.readStore = async () => ({ apples: storeRows });
  sheetsApi.readDataFromSheet = async (_auth, pageName) => {
    if (pageName === "Store") return storeRows;
    if (pageName === "Coupons") return coupons;
    if (pageName === "Properties") return [];
    if (pageName === "Order-Reports") {
      return [
        {
          "Order ID": "555",
          "Items Purchased": "Whip 1M + - Liberty (2)",
        },
      ];
    }
    return [];
  };
  sheetsApi.appendData = async (_auth, pageName, values) => {
    appended.push({ pageName, values });
  };
  sheetsApi.updateInventory = async (_auth, itemsPurchased, reduceInventory) => {
    inventoryUpdates.push({ itemsPurchased, reduceInventory });
  };
  sheetsApi.getOrderDetails = async (_auth, orderId) => {
    if (String(orderId) === "555") {
      return {
        "Order ID": "555",
        "Items Purchased": "Whip 1M + - Liberty (2)",
      };
    }
    return null;
  };
}

function stubStripe() {
  lastRetrievedId = null;
  retrieveResult = {
    id: "pi_store",
    status: "succeeded",
    amount: 2348,
  };
  stripeClient.paymentIntents.create = async (payload) => ({
    client_secret: "sec_test_store",
    amount: payload.amount,
  });
  stripeClient.paymentIntents.retrieve = async (id) => {
    lastRetrievedId = id;
    return retrieveResult;
  };
}

let app;

before(() => {
  stubSheets();
  stubStripe();
  app = require("./server");
});

beforeEach(() => {
  stubSheets();
  stubStripe();
});

describe("legacy public writes", () => {
  test("closes add-report, update-inventory, and add-pending-etransfer", async () => {
    const report = await request(app).post("/google-sheets/add-report").send({});
    const inventory = await request(app)
      .post("/google-sheets/update-inventory")
      .send({ itemsPurchased: { Apple: 1 }, reduceInventory: true });
    const pending = await request(app)
      .post("/google-sheets/add-pending-etransfer")
      .send({});

    assert.equal(report.status, 403);
    assert.equal(inventory.status, 403);
    assert.equal(pending.status, 403);
    assert.equal(appended.length, 0);
    assert.equal(inventoryUpdates.length, 0);
  });
});

describe("store card complete", () => {
  test("writes the order and reduces inventory after a matching succeeded payment", async () => {
    const response = await request(app)
      .post("/stripe/complete-store-card-checkout")
      .send({ paymentIntentId: "pi_store", ...checkoutFields });

    assert.equal(response.status, 200);
    assert.equal(lastRetrievedId, "pi_store");
    assert.equal(appended.length, 1);
    assert.equal(appended[0].pageName, "Order-Reports");
    assert.equal(inventoryUpdates.length, 1);
    assert.deepEqual(inventoryUpdates[0].itemsPurchased, {
      "Liberty|Whip 1M +": 1,
    });
    assert.equal(inventoryUpdates[0].reduceInventory, true);
  });

  test("rejects a missing payment intent without writing", async () => {
    const response = await request(app)
      .post("/stripe/complete-store-card-checkout")
      .send(checkoutFields);

    assert.equal(response.status, 400);
    assert.equal(appended.length, 0);
    assert.equal(inventoryUpdates.length, 0);
  });

  test("rejects a payment that has not succeeded", async () => {
    retrieveResult = { id: "pi_store", status: "requires_payment_method", amount: 2348 };
    const response = await request(app)
      .post("/stripe/complete-store-card-checkout")
      .send({ paymentIntentId: "pi_store", ...checkoutFields });

    assert.equal(response.status, 400);
    assert.equal(appended.length, 0);
  });

  test("rejects a payment amount that does not match the cart", async () => {
    retrieveResult = { id: "pi_store", status: "succeeded", amount: 50 };
    const response = await request(app)
      .post("/stripe/complete-store-card-checkout")
      .send({ paymentIntentId: "pi_store", ...checkoutFields });

    assert.equal(response.status, 400);
    assert.equal(appended.length, 0);
    assert.equal(inventoryUpdates.length, 0);
  });
});

describe("store e-transfer submit", () => {
  test("prices the cart, writes pending and report rows, and reduces inventory", async () => {
    const response = await request(app)
      .post("/google-sheets/submit-store-etransfer")
      .send(checkoutFields);

    assert.equal(response.status, 200);
    assert.equal(response.body.total, 22.8);
    assert.deepEqual(
      appended.map((entry) => entry.pageName),
      ["Pending-E-Transfers", "Order-Reports"],
    );
    assert.equal(inventoryUpdates.length, 1);
    assert.equal(inventoryUpdates[0].reduceInventory, true);
  });

  test("refuses a cart that asks for more than sheet inventory", async () => {
    const response = await request(app)
      .post("/google-sheets/submit-store-etransfer")
      .send({
        ...checkoutFields,
        items: [{ title: "Liberty", size: "Whip 1M +", quantity: 5 }],
      });

    assert.equal(response.status, 400);
    assert.equal(appended.length, 0);
    assert.equal(inventoryUpdates.length, 0);
  });
});

describe("booking payment log", () => {
  test("logs a paid dome booking from the server quote", async () => {
    const response = await request(app)
      .post("/google-sheets/log-booking-payment")
      .send({
        propertyId: "dome",
        startDate: "2026-07-01",
        endDate: "2026-07-03",
        name: "Pat",
        email: "pat@example.com",
        paymentMethod: "etransfer",
      });

    assert.equal(response.status, 200);
    assert.equal(response.body.logged, true);
    assert.deepEqual(
      appended.map((entry) => entry.pageName),
      ["Pending-E-Transfers", "Order-Reports"],
    );
    assert.equal(inventoryUpdates.length, 0);
  });

  test("skips logging when the quote does not require payment", async () => {
    const response = await request(app)
      .post("/google-sheets/log-booking-payment")
      .send({
        propertyId: "yurt",
        startDate: "2026-07-01",
        endDate: "2026-07-03",
        name: "Pat",
        email: "pat@example.com",
        paymentMethod: "none",
      });

    assert.equal(response.status, 200);
    assert.equal(response.body.logged, false);
    assert.equal(appended.length, 0);
  });

  test("rejects a store-style payload without writing", async () => {
    const response = await request(app)
      .post("/google-sheets/log-booking-payment")
      .send({
        items: [{ title: "Liberty", quantity: 1 }],
        total: "$1.00",
      });

    assert.equal(response.status, 400);
    assert.equal(appended.length, 0);
  });

  test("rejects an unknown property without writing", async () => {
    const response = await request(app)
      .post("/google-sheets/log-booking-payment")
      .send({
        propertyId: "castle",
        startDate: "2026-07-01",
        endDate: "2026-07-03",
        name: "Pat",
        email: "pat@example.com",
        paymentMethod: "credit",
      });

    assert.equal(response.status, 404);
    assert.equal(appended.length, 0);
  });
});

describe("admin restock", () => {
  test("rejects anonymous restock", async () => {
    const response = await request(app)
      .post("/google-sheets/admin/restock-inventory")
      .send({ orderId: "555" });

    assert.equal(response.status, 401);
    assert.equal(inventoryUpdates.length, 0);
  });

  test("restocks sized items from the order report", async () => {
    const agent = request.agent(app);
    await agent.post("/admin/login").send({
      username: "farm-admin",
      password: "correct-horse",
    });

    const response = await agent
      .post("/google-sheets/admin/restock-inventory")
      .send({ orderId: "555" });

    assert.equal(response.status, 200);
    assert.equal(inventoryUpdates.length, 1);
    assert.deepEqual(inventoryUpdates[0].itemsPurchased, {
      "Liberty|Whip 1M +": 2,
    });
    assert.equal(inventoryUpdates[0].reduceInventory, false);
  });
});
