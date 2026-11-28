import request from "supertest";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import app from "../../app.js";
import { generateAccessToken } from "../../utils/jwt.js";

const id = () => new mongoose.Types.ObjectId();
const customerToken = generateAccessToken({ _id: id(), role: "customer" });
const adminToken = generateAccessToken({ _id: id(), role: "admin" });
const auth = (token) => ({ Authorization: `Bearer ${token}` });

describe("basic hardening", () => {
  test("GET /health answers 200", async () => {
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe("up");
  });

   test("unknown routes return the standard JSON 404", async () => {
    const res = await request(app).get("/api/v1/does-not-exist");
    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ success: false, errors: ["ROUTE_NOT_FOUND"] });
  });

  test("security headers are set and the framework is not advertised", async () => {
    const res = await request(app).get("/health");
    expect(res.headers["x-powered-by"]).toBeUndefined();
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["x-request-id"]).toBeDefined();
  });

  test("malformed JSON returns 400 without echoing the parser message", async () => {
    const res = await request(app)
      .post("/api/v1/auth/login")
      .set("Content-Type", "application/json")
      .send('{"email": ');
    expect(res.status).toBe(400);
    expect(res.body.errors).toEqual(["INVALID_JSON"]);
  });

  test("bodies over 10kb are rejected with 413", async () => {
    const res = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "a@b.com", password: "x".repeat(20000) });
    expect(res.status).toBe(413);
  });
});

describe("required security test 1: protected routes need a token", () => {
  const protectedRoutes = [
    ["get", "/api/v1/users/me"],
    ["patch", "/api/v1/users/me"],
    ["get", "/api/v1/users"],
    ["get", "/api/v1/cart"],
    ["post", "/api/v1/cart/items"],
    ["get", "/api/v1/orders"],
    ["post", "/api/v1/orders"],
    ["post", "/api/v1/payments/checkout/64b7f0c2a1b2c3d4e5f60718"],
    ["post", "/api/v1/payments/64b7f0c2a1b2c3d4e5f60718/refund"],
    ["get", "/api/v1/admin/orders"],
    ["post", "/api/v1/products"],
  ];

  test.each(protectedRoutes)("%s %s without a token -> 401", async (method, path) => {
    const res = await request(app)[method](path);
    expect(res.status).toBe(401);
  });

  test("a garbage token -> 401", async () => {
    const res = await request(app).get("/api/v1/users/me").set(auth("garbage"));
    expect(res.status).toBe(401);
  });

  test("a token signed with another secret -> 401", async () => {
    const forged = jwt.sign({ sub: String(id()), role: "admin" }, "attacker-secret");
    const res = await request(app).get("/api/v1/users/me").set(auth(forged));
    expect(res.status).toBe(401);
  });

  test('an unsigned token with alg "none" -> 401', async () => {
    const header = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url");
    const payload = Buffer.from(JSON.stringify({ sub: String(id()), role: "admin" })).toString("base64url");
    const res = await request(app).get("/api/v1/users").set(auth(`${header}.${payload}.`));
    expect(res.status).toBe(401);
  });

  test("an expired token -> 401", async () => {
    const expired = jwt.sign({ sub: String(id()), role: "customer" }, process.env.JWT_ACCESS_SECRET, {
      algorithm: "HS256",
      expiresIn: -10,
    });
    const res = await request(app).get("/api/v1/users/me").set(auth(expired));
    expect(res.status).toBe(401);
  });
});

describe("required security test 2: a customer cannot use admin routes", () => {
  const adminRoutes = [
    ["get", "/api/v1/users"],
    ["patch", "/api/v1/users/64b7f0c2a1b2c3d4e5f60718/role"],
    ["delete", "/api/v1/users/64b7f0c2a1b2c3d4e5f60718"],
    ["get", "/api/v1/admin/orders"],
    ["patch", "/api/v1/admin/orders/64b7f0c2a1b2c3d4e5f60718/status"],
    ["post", "/api/v1/products"],
    ["patch", "/api/v1/products/64b7f0c2a1b2c3d4e5f60718"],
    ["delete", "/api/v1/products/64b7f0c2a1b2c3d4e5f60718"],
    ["patch", "/api/v1/products/64b7f0c2a1b2c3d4e5f60718/image"],
    ["post", "/api/v1/categories"],
    ["post", "/api/v1/payments/64b7f0c2a1b2c3d4e5f60718/refund"],
  ];

  test.each(adminRoutes)("%s %s as a customer -> 403", async (method, path) => {
    const res = await request(app)[method](path).set(auth(customerToken)).send({});
    expect(res.status).toBe(403);
  });
});

describe("required security test 5: NoSQL injection is rejected", () => {
  test("operator object as email on login -> 400", async () => {
    const res = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: { $ne: null }, password: "anything" });
    expect(res.status).toBe(400);
  });

  test("operator object as password on login -> 400", async () => {
    const res = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "a@b.com", password: { $ne: null } });
    expect(res.status).toBe(400);
  });

  test("operator in the query string -> 400", async () => {
    const res = await request(app).get("/api/v1/products?$where=1");
    expect(res.status).toBe(400);
  });

  test("repeated query parameters (parameter pollution) -> 400", async () => {
    const res = await request(app).get("/api/v1/products?sort=price&sort=name");
    expect(res.status).toBe(400);
    expect(res.body.errors).toEqual(["PARAMETER_POLLUTION"]);
  });
});

describe("required security test 6: webhook signature", () => {
  test("no signature -> 401", async () => {
    const res = await request(app).post("/api/v1/payments/webhook").query({
      reference: "REF1",
      external_reference: "64b7f0c2a1b2c3d4e5f60718",
    });
    expect(res.status).toBe(401);
  });

  test("a signature made with the wrong secret -> 401", async () => {
    const forged = jwt.sign({ any: "thing" }, "not-the-webhook-secret");
    const res = await request(app).post("/api/v1/payments/webhook").query({
      signature: forged,
      reference: "REF1",
      external_reference: "64b7f0c2a1b2c3d4e5f60718",
    });
    expect(res.status).toBe(401);
  });
});

describe("product image upload rules", () => {
  test("a non-image mime type is rejected before anything is saved", async () => {
    const res = await request(app)
      .patch("/api/v1/products/64b7f0c2a1b2c3d4e5f60718/image")
      .set(auth(adminToken))
      .attach("image", Buffer.from("just text"), { filename: "x.txt", contentType: "text/plain" });
    expect(res.status).toBe(400);
    expect(res.body.errors).toEqual(["INVALID_FILE_TYPE"]);
  });

  test("a file that claims to be a PNG but is not -> 400", async () => {
    const res = await request(app)
      .patch("/api/v1/products/64b7f0c2a1b2c3d4e5f60718/image")
      .set(auth(adminToken))
      .attach("image", Buffer.from("this is not a png at all"), {
        filename: "fake.png",
        contentType: "image/png",
      });
    expect(res.status).toBe(400);
    expect(res.body.errors).toEqual(["INVALID_FILE_CONTENT"]);
  });

  test("a file over 2 MB -> 400", async () => {
    const big = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.alloc(3 * 1024 * 1024)]);
    const res = await request(app)
      .patch("/api/v1/products/64b7f0c2a1b2c3d4e5f60718/image")
      .set(auth(adminToken))
      .attach("image", big, { filename: "big.png", contentType: "image/png" });
    expect(res.status).toBe(400);
    expect(res.body.errors).toEqual(["LIMIT_FILE_SIZE"]);
  });
});

describe("JWT security", () => {
  test("a token with an unsupported algorithm -> 401", async () => {
    const forged = jwt.sign(
      { sub: String(id()), role: "customer" },
      "attacker-secret",
      { algorithm: "HS384" }
    );

    const res = await request(app)
      .get("/api/v1/users/me")
      .set(auth(forged));

    expect(res.status).toBe(401);
  });

  test("a token with no subject -> 401", async () => {
    const token = jwt.sign(
      { role: "admin" },
      process.env.JWT_ACCESS_SECRET,
      { algorithm: "HS256", expiresIn: "15m" }
    );

    const res = await request(app)
      .get("/api/v1/users/me")
      .set(auth(token));

    expect(res.status).toBe(401);
  });

  test("a token with a malformed subject -> 401", async () => {
    const token = generateAccessToken({
      _id: "not-a-valid-id",
      role: "customer",
    });

    const res = await request(app)
      .get("/api/v1/users/me")
      .set(auth(token));

    expect(res.status).toBe(401);
  });
});