const { before, beforeEach, describe, test } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");

process.env.NODE_ENV = "test";
process.env.ADMIN_USERNAME = "farm-admin";
process.env.ADMIN_PASSWORD = "correct-horse";
process.env.SESSION_SECRET = "test-session-secret";
process.env.STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY || "sk_test_dummy";

const sheetsApi = require("./utility/GoogleSheetsAPI");

const advertisedCoupon = {
  CODE: "SPRING",
  "WHEN BUYING": "Apple",
  "DOLLARS SAVED": "5",
  DESCRIPTION: "Spring sale",
  ADVERTISED: "TRUE",
};
const privateCoupon = {
  CODE: "FRIEND",
  "WHEN BUYING": "Pear",
  "DOLLARS SAVED": "10",
  DESCRIPTION: "Friend code",
  ADVERTISED: "FALSE",
};

function stubSheets() {
  sheetsApi.authorize = async () => ({});
  sheetsApi.readStore = async () => ({ apples: [] });
  sheetsApi.readDataFromSheet = async (_auth, pageName) => {
    if (pageName === "Coupons") return [advertisedCoupon, privateCoupon];
    if (pageName === "Pending-E-Transfers") {
      return [{ Name: "Pat", Email: "pat@example.com" }];
    }
    if (pageName === "Events") {
      return [
        { NAME: "Public Walk", PUBLIC: "true" },
        { NAME: "Private Dinner", PUBLIC: "false" },
      ];
    }
    if (pageName === "Event Registration") {
      return [{ EVENT: "Public Walk", NAME: "Pat", EMAIL: "pat@example.com" }];
    }
    if (pageName === "Order-Reports") {
      return [{ "Order ID": "123", Name: "Pat", Email: "pat@example.com" }];
    }
    return [];
  };
  sheetsApi.getOrderDetails = async (_auth, orderId) => {
    if (orderId === "123") {
      return { "Order ID": "123", Name: "Pat", Email: "pat@example.com" };
    }
    return null;
  };
  sheetsApi.appendData = async () => {};
  sheetsApi.confirmOrders = async () => {};
  sheetsApi.removeOrder = async () => {};
  sheetsApi.updateInventory = async () => {};
}

let app;

before(() => {
  stubSheets();
  app = require("./server");
});

beforeEach(() => {
  stubSheets();
});

async function login(agent) {
  return agent.post("/admin/login").send({
    username: "farm-admin",
    password: "correct-horse",
  });
}

describe("admin login", () => {
  test("rejects a wrong password", async () => {
    const response = await request(app).post("/admin/login").send({
      username: "farm-admin",
      password: "wrong",
    });

    assert.equal(response.status, 401);
    assert.equal(response.headers["set-cookie"], undefined);
  });

  test("sets an HttpOnly session cookie for the shared admin account", async () => {
    const response = await request(app).post("/admin/login").send({
      username: "farm-admin",
      password: "correct-horse",
    });

    assert.equal(response.status, 200);
    const cookie = response.headers["set-cookie"][0];
    assert.match(cookie, /HttpOnly/i);
    assert.match(cookie, /mg_admin_session=/);
  });

  test("reports a signed-in session after login", async () => {
    const agent = request.agent(app);
    await login(agent);

    const response = await agent.get("/admin/session");
    assert.equal(response.status, 200);
    assert.equal(response.body.isAdmin, true);
  });

  test("clears the session on logout", async () => {
    const agent = request.agent(app);
    await login(agent);
    await agent.post("/admin/logout");

    const response = await agent.get("/admin/session");
    assert.equal(response.body.isAdmin, false);
  });
});

describe("admin route protection", () => {
  test("rejects pending e-transfer reads without a session", async () => {
    const response = await request(app).get("/google-sheets/pending-etransfers");
    assert.equal(response.status, 401);
  });

  test("returns pending e-transfers after login", async () => {
    const agent = request.agent(app);
    await login(agent);

    const response = await agent.get("/google-sheets/pending-etransfers");
    assert.equal(response.status, 200);
    assert.equal(response.body[0].Email, "pat@example.com");
  });

  test("rejects order details without a session", async () => {
    const response = await request(app)
      .post("/google-sheets/get-order-details")
      .send({ orderId: "123" });
    assert.equal(response.status, 401);
  });

  test("rejects event registrations without a session", async () => {
    const response = await request(app).get(
      "/google-sheets/events/Public%20Walk/registrations",
    );
    assert.equal(response.status, 401);
  });

  test("rejects private event lists without a session", async () => {
    const response = await request(app).get(
      "/google-sheets/events?includePrivate=true",
    );
    assert.equal(response.status, 401);
  });

  test("hides a private event fetched by name without a session", async () => {
    const response = await request(app).get(
      "/google-sheets/events/Private%20Dinner",
    );
    assert.equal(response.status, 404);
  });

  test("rejects a tampered admin session cookie", async () => {
    const response = await request(app)
      .get("/google-sheets/pending-etransfers")
      .set("Cookie", "mg_admin_session=not-a-valid-session");
    assert.equal(response.status, 401);
  });

  test("rejects admin writes without a session", async () => {
    const confirm = await request(app)
      .post("/google-sheets/confirm-orders")
      .send([]);
    const remove = await request(app)
      .post("/google-sheets/remove-order")
      .send({ orderId: "123" });
    const coupon = await request(app)
      .post("/google-sheets/add-coupon")
      .send({ CODE: "NEW" });
    const event = await request(app)
      .post("/google-sheets/add-event")
      .send({ NAME: "New Event" });
    const gratuity = await request(app)
      .post("/google-sheets/events/create-gratuity-link")
      .send({
        eventName: "Public Walk",
        name: "Pat",
        email: "pat@example.com",
      });
    const fullCoupons = await request(app).get("/google-sheets/coupons");

    assert.equal(confirm.status, 401);
    assert.equal(remove.status, 401);
    assert.equal(coupon.status, 401);
    assert.equal(event.status, 401);
    assert.equal(gratuity.status, 401);
    assert.equal(fullCoupons.status, 401);
  });
});

describe("public store access", () => {
  test("still returns store data without a session", async () => {
    const response = await request(app).get("/google-sheets/store-data");
    assert.equal(response.status, 200);
  });

  test("still returns public events without private ones", async () => {
    const response = await request(app).get("/google-sheets/events");
    assert.equal(response.status, 200);
    assert.deepEqual(
      response.body.map((event) => event.NAME),
      ["Public Walk"],
    );
  });

  test("still returns a public event by name without a session", async () => {
    const response = await request(app).get(
      "/google-sheets/events/Public%20Walk",
    );
    assert.equal(response.status, 200);
    assert.equal(response.body.NAME, "Public Walk");
  });

  test("still accepts a public inventory update without a session", async () => {
    const response = await request(app)
      .post("/google-sheets/update-inventory")
      .send({ itemsPurchased: { Apple: 1 }, reduceInventory: true });
    assert.equal(response.status, 200);
  });
});

describe("coupon visibility", () => {
  test("public coupon list includes advertised codes only", async () => {
    const response = await request(app).get("/google-sheets/valid-coupons");
    assert.equal(response.status, 200);
    assert.deepEqual(
      response.body.map((coupon) => coupon.CODE),
      ["SPRING"],
    );
  });

  test("looks up one coupon by code without listing the others", async () => {
    const response = await request(app)
      .post("/google-sheets/lookup-coupon")
      .send({ code: "FRIEND" });

    assert.equal(response.status, 200);
    assert.equal(response.body.CODE, "FRIEND");
    assert.equal(response.body.ADVERTISED, "FALSE");
  });

  test("returns not found for an unknown coupon code", async () => {
    const response = await request(app)
      .post("/google-sheets/lookup-coupon")
      .send({ code: "NOPE" });
    assert.equal(response.status, 404);
  });

  test("returns the full coupon list only after login", async () => {
    const anonymous = await request(app).get("/google-sheets/coupons");
    assert.equal(anonymous.status, 401);

    const agent = request.agent(app);
    await login(agent);
    const response = await agent.get("/google-sheets/coupons");
    assert.equal(response.status, 200);
    assert.deepEqual(
      response.body.map((coupon) => coupon.CODE),
      ["SPRING", "FRIEND"],
    );
  });
});

describe("CORS", () => {
  test("allows the live site origin", async () => {
    const response = await request(app)
      .get("/google-sheets/store-data")
      .set("Origin", "https://www.maplegrovepermaculture.com");

    assert.equal(
      response.headers["access-control-allow-origin"],
      "https://www.maplegrovepermaculture.com",
    );
    assert.equal(response.headers["access-control-allow-credentials"], "true");
  });

  test("does not allow a random website origin", async () => {
    const response = await request(app)
      .get("/google-sheets/store-data")
      .set("Origin", "https://evil.example");

    assert.notEqual(
      response.headers["access-control-allow-origin"],
      "https://evil.example",
    );
  });
});
