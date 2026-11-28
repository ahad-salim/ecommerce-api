import { createSlug } from "../../utils/slug.js";

describe("createSlug", () => {
  test("lower-cases and joins words with hyphens", () => {
    expect(createSlug("  Samsung Galaxy S24  ")).toBe("samsung-galaxy-s24");
  });

  test("removes special characters", () => {
    expect(createSlug("Phone (64GB) & Case!")).toBe("phone-64gb-case");
  });
});
