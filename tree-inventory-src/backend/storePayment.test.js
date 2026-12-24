const { before, beforeEach, describe, test } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");

process.env.NODE_ENV = "test";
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
  {
    CODE: "FRIEND3",
    "WHEN BUYING": "Liberty",
    "DOLLARS SAVED": "3",
    DESCRIPTION: "Friend code",
    ADVERTISED: "FALSE",
  },
  {
    CODE: "PEARONLY",
    "WHEN BUYING": "Bartlett",
    "DOLLARS SAVED": "10",
    DESCRIPTION: "Pear only",
    ADVERTISED: "TRUE",
  },
];

function stubSheets() {
  sheetsApi.authorize = async () => ({});
  sheetsApi.readStore = async () => ({ apples: storeRows });
  sheetsApi.readDataFromSheet = async (_auth, pageName) => {
    if (pageName === "Store") return storeRows;
    if (pageName === "Coupons") return coupons;
    return [];
  };
}

function stubStripe() {
  stripeClient.paymentIntents.create = async (payload) => {
    lastStripeCreate = payload;
    return { client_secret: "sec_test_store" };
  };
}

let app;
let lastStripeCreate;

before(() => {
  stubSheets();
  stubStripe();
  app = require("./server");
});

beforeEach(() => {
  stubSheets();
  stubStripe();
  lastStripeCreate = null;
});

describe("store card payment intent", () => {
  test("charges the sheet price plus tax and card fee for one item", async () => {
    const response = await request(app)
      .post("/stripe/create-store-payment-intent")
      .send({
        items: [{ title: "Liberty", size: "Whip 1M +", quantity: 1 }],
        couponCodes: [],
      });

    assert.equal(response.status, 200);
    assert.equal(response.body.clientSecret, "sec_test_store");
    assert.equal(response.body.amount, 2348);
    assert.equal(lastStripeCreate.amount, 2348);
    assert.equal(lastStripeCreate.currency, "CAD");
  });

  test("uses the sheet price for the selected size", async () => {
    const response = await request(app)
      .post("/stripe/create-store-payment-intent")
      .send({
        items: [{ title: "Liberty", size: "2M +", quantity: 1 }],
        couponCodes: [],
      });

    assert.equal(response.status, 200);
    assert.equal(response.body.amount, 4110);
    assert.equal(lastStripeCreate.amount, 4110);
  });

  test("multiplies the sheet price by quantity", async () => {
    const response = await request(app)
      .post("/stripe/create-store-payment-intent")
      .send({
        items: [{ title: "Liberty", size: "Whip 1M +", quantity: 3 }],
        couponCodes: [],
      });

    assert.equal(response.status, 200);
    assert.equal(response.body.amount, 7045);
    assert.equal(lastStripeCreate.amount, 7045);
  });

  test("subtracts a valid coupon before tax and card fee", async () => {
    const response = await request(app)
      .post("/stripe/create-store-payment-intent")
      .send({
        items: [{ title: "Liberty", size: "Whip 1M +", quantity: 1 }],
        couponCodes: ["LIBERTY5"],
      });

    assert.equal(response.status, 200);
    assert.equal(response.body.amount, 1761);
    assert.equal(lastStripeCreate.amount, 1761);
  });

  test("refuses the same coupon code twice", async () => {
    const response = await request(app)
      .post("/stripe/create-store-payment-intent")
      .send({
        items: [{ title: "Liberty", size: "Whip 1M +", quantity: 1 }],
        couponCodes: ["LIBERTY5", "LIBERTY5"],
      });

    assert.equal(response.status, 400);
    assert.equal(response.body.clientSecret, undefined);
    assert.equal(lastStripeCreate, null);
  });

  test("stacks multiple valid coupons", async () => {
    const response = await request(app)
      .post("/stripe/create-store-payment-intent")
      .send({
        items: [{ title: "Liberty", size: "Whip 1M +", quantity: 1 }],
        couponCodes: ["LIBERTY5", "FRIEND3"],
      });

    assert.equal(response.status, 200);
    assert.equal(response.body.amount, 1409);
    assert.equal(lastStripeCreate.amount, 1409);
  });

  test("refuses a coupon whose cart conditions are not met", async () => {
    const response = await request(app)
      .post("/stripe/create-store-payment-intent")
      .send({
        items: [{ title: "Liberty", size: "Whip 1M +", quantity: 1 }],
        couponCodes: ["PEARONLY"],
      });

    assert.equal(response.status, 400);
    assert.equal(response.body.clientSecret, undefined);
    assert.equal(lastStripeCreate, null);
  });

  test("refuses an unknown coupon code", async () => {
    const response = await request(app)
      .post("/stripe/create-store-payment-intent")
      .send({
        items: [{ title: "Liberty", size: "Whip 1M +", quantity: 1 }],
        couponCodes: ["NOPE"],
      });

    assert.equal(response.status, 400);
    assert.equal(response.body.clientSecret, undefined);
    assert.equal(lastStripeCreate, null);
  });

  test("refuses an item that is not on the sheet", async () => {
    const response = await request(app)
      .post("/stripe/create-store-payment-intent")
      .send({
        items: [{ title: "Missing Tree", size: "Whip 1M +", quantity: 1 }],
        couponCodes: [],
      });

    assert.equal(response.status, 400);
    assert.equal(response.body.clientSecret, undefined);
    assert.equal(lastStripeCreate, null);
  });

  test("refuses an empty cart", async () => {
    const response = await request(app)
      .post("/stripe/create-store-payment-intent")
      .send({
        items: [],
        couponCodes: [],
      });

    assert.equal(response.status, 400);
    assert.equal(response.body.clientSecret, undefined);
    assert.equal(lastStripeCreate, null);
  });

  test("ignores a client-supplied store dollar amount", async () => {
    const response = await request(app)
      .post("/stripe/create-store-payment-intent")
      .send({
        amount: 50,
        items: [{ title: "Liberty", size: "Whip 1M +", quantity: 1 }],
        couponCodes: [],
      });

    assert.equal(response.status, 200);
    assert.equal(response.body.amount, 2348);
    assert.equal(lastStripeCreate.amount, 2348);
  });

  test("prices mixed sizes of the same variety on their own lines", async () => {
    const response = await request(app)
      .post("/stripe/create-store-payment-intent")
      .send({
        items: [
          { title: "Liberty", size: "Whip 1M +", quantity: 1 },
          { title: "Liberty", size: "2M +", quantity: 1 },
        ],
        couponCodes: [],
      });

    assert.equal(response.status, 200);
    assert.equal(response.body.amount, 6458);
    assert.equal(lastStripeCreate.amount, 6458);
  });
});

describe("donation payment intent", () => {
  test("still creates a payment intent from the posted amount", async () => {
    const response = await request(app)
      .post("/stripe/create-payment-intent")
      .send({ amount: 2500 });

    assert.equal(response.status, 200);
    assert.equal(response.body.clientSecret, "sec_test_store");
    assert.equal(lastStripeCreate.amount, 2500);
  });
});
