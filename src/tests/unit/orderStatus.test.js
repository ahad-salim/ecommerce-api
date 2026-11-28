import { canTransition, ORDER_STATUSES } from "../../utils/orderStatus.js";

const ALLOWED = [
  ["pending", "paid"],
  ["pending", "failed"],
  ["pending", "cancelled"],
  ["paid", "processing"],
  ["paid", "refunded"],
  ["processing", "shipped"],
  ["shipped", "delivered"],
];

describe("order status transitions", () => {
  test.each(ALLOWED)("%s -> %s is allowed", (from, to) => {
    expect(canTransition(from, to)).toBe(true);
  });

  test("every move that is not in the lifecycle diagram is blocked", () => {
    const allowed = new Set(ALLOWED.map(([from, to]) => `${from}>${to}`));

    for (const from of ORDER_STATUSES) {
      for (const to of ORDER_STATUSES) {
        if (!allowed.has(`${from}>${to}`)) {
          expect([from, to, canTransition(from, to)]).toEqual([from, to, false]);
        }
      }
    }
  });

  test("final states have no way out", () => {
    for (const final of ["delivered", "failed", "cancelled", "refunded"]) {
      for (const to of ORDER_STATUSES) expect(canTransition(final, to)).toBe(false);
    }
  });

  test("an unknown status is never allowed", () => {
    expect(canTransition("nonsense", "paid")).toBe(false);
  });
});
