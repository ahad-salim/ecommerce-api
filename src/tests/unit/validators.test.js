import {
  changePasswordSchema,
  loginSchema,
  registerSchema,
} from "../../validators/auth.validator.js";

const valid = {
  name: "Ahad Salim",
  email: "ahad@Test.com",
  password: "Str0ng!Pass",
};

describe("registerSchema", () => {
  test("accepts a valid body and normalises the email", () => {
    const result = registerSchema.safeParse(valid);
    expect(result.success).toBe(true);
    expect(result.data.email).toBe("ahad@test.com");
  });

  test("strips unknown fields such as role", () => {
    const result = registerSchema.safeParse({
      ...valid,
      role: "admin",
      isVerified: true,
    });
    expect(result.success).toBe(true);
    expect(result.data.role).toBeUndefined();
    expect(result.data.isVerified).toBeUndefined();
  });

  test.each([
    "short1!",
    "alllowercase1!",
    "ALLUPPERCASE1!",
    "NoNumbers!!",
    "NoSymbols123",
  ])("rejects the weak password %s", (password) => {
    expect(registerSchema.safeParse({ ...valid, password }).success).toBe(
      false,
    );
  });

  test.each([
    "ahad",
    "ahad@",
    "ahad@.com",
    "ahad.com",
    "ahad@email",
  ])("rejects wrong email type %s", (email) => {
    expect(registerSchema.safeParse({ ...valid, email }).success).toBe(
      false,
    );
  });

  test("requires at least two names", () => {
    expect(
      registerSchema.safeParse({ ...valid, name: "Salim" }).success,
    ).toBe(false);
  });

  test("rejects an object where a string is expected (NoSQL injection shape)", () => {
    expect(
      registerSchema.safeParse({ ...valid, email: { $ne: null } }).success,
    ).toBe(false);
  });
});

describe("loginSchema", () => {
  test("rejects operator objects", () => {
    expect(
      loginSchema.safeParse({ email: { $gt: "" }, password: "x" }).success,
    ).toBe(false);
    expect(
      loginSchema.safeParse({ email: "a@b.com", password: { $ne: null } })
        .success,
    ).toBe(false);
  });
});

describe("changePasswordSchema", () => {
  test("rejects a new password equal to the current one", () => {
    const result = changePasswordSchema.safeParse({
      currentPassword: "Str0ng!Pass",
      newPassword: "Str0ng!Pass",
    });
    expect(result.success).toBe(false);
  });
});
