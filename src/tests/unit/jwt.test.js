import jwt from "jsonwebtoken";
import {
  generateAccessToken,
  generateRefreshToken,
  hashRefreshToken,
  verifyAccessToken,
} from "../../utils/jwt.js";
import { hashPassword, comparePassword } from "../../utils/password.js";

const user = { _id: "64b7f0c2a1b2c3d4e5f60718", role: "customer" };

describe("access tokens", () => {
  test("carry the user id and role and verify correctly", () => {
    const decoded = verifyAccessToken(generateAccessToken(user));
    expect(decoded.sub).toBe(user._id);
    expect(decoded.role).toBe("customer");
  });

  test("are rejected when signed with another secret", () => {
    const forged = jwt.sign({ sub: user._id, role: "admin" }, "another-secret");
    expect(() => verifyAccessToken(forged)).toThrow();
  });

  test('are rejected when the algorithm is "none"', () => {
    const header = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url");
    const payload = Buffer.from(JSON.stringify({ sub: user._id, role: "admin" })).toString("base64url");
    expect(() => verifyAccessToken(`${header}.${payload}.`)).toThrow();
  });

  test("are rejected when a different HMAC algorithm is used", () => {
    const hs512 = jwt.sign({ sub: user._id }, process.env.JWT_ACCESS_SECRET, { algorithm: "HS512" });
    expect(() => verifyAccessToken(hs512)).toThrow();
  });

  test("are rejected once expired", () => {
    const expired = jwt.sign({ sub: user._id }, process.env.JWT_ACCESS_SECRET, {
      algorithm: "HS256",
      expiresIn: -10,
    });
    expect(() => verifyAccessToken(expired)).toThrow();
  });
});

describe("refresh tokens", () => {
  test("are random and long", () => {
    const a = generateRefreshToken();
    const b = generateRefreshToken();
    expect(a).not.toBe(b);
    expect(a.length).toBeGreaterThanOrEqual(128);
  });

  test("are stored as a deterministic sha256 hash, never as the token itself", () => {
    const token = generateRefreshToken();
    expect(hashRefreshToken(token)).toBe(hashRefreshToken(token));
    expect(hashRefreshToken(token)).not.toBe(token);
    expect(hashRefreshToken(token)).toHaveLength(64);
  });
});

describe("passwords", () => {
  test("are hashed with bcrypt and compared correctly", async () => {
    const hash = await hashPassword("Str0ng!Pass");
    expect(hash).not.toBe("Str0ng!Pass");
    expect(hash.startsWith("$2")).toBe(true);
    expect(await comparePassword("Str0ng!Pass", hash)).toBe(true);
    expect(await comparePassword("wrong", hash)).toBe(false);
  });
});

