import { describe, expect, it } from "vitest";
import { buildInitiateRefundSchema } from "../schemas/payment.schema";
import { mapAttemptStatusToUiState } from "../types/checkout";
import { formatPrice } from "../utils/format-price";

describe("payment schema & state helpers", () => {
  it("validates partial and full refund amounts against backend refundable balance", () => {
    const schema = buildInitiateRefundSchema(500);
    expect(schema.safeParse({ amount: "500.00", reason: "Full" }).success).toBe(
      true,
    );
    expect(schema.safeParse({ amount: "125.50" }).success).toBe(true);
    expect(schema.safeParse({ amount: "0" }).success).toBe(false);
    expect(schema.safeParse({ amount: "500.01" }).success).toBe(false);
    expect(schema.safeParse({ amount: "-10" }).success).toBe(false);
    expect(schema.safeParse({ amount: "abc" }).success).toBe(false);
  });

  it("maps backend payment attempt statuses to UI states", () => {
    expect(mapAttemptStatusToUiState("CAPTURED")).toBe("SUCCEEDED");
    expect(mapAttemptStatusToUiState("AUTHORIZED")).toBe(
      "VERIFICATION_PENDING",
    );
    expect(mapAttemptStatusToUiState("PENDING")).toBe("PROCESSING");
    expect(mapAttemptStatusToUiState("CREATED")).toBe("PROCESSING");
    expect(mapAttemptStatusToUiState("FAILED")).toBe("FAILED");
    expect(mapAttemptStatusToUiState("CANCELLED")).toBe("CANCELLED");
    expect(mapAttemptStatusToUiState("REFUNDED")).toBe("REFUNDED");
    expect(mapAttemptStatusToUiState("PARTIALLY_REFUNDED")).toBe(
      "PARTIALLY_REFUNDED",
    );
  });

  it("formats prices dynamically according to the provided currency", () => {
    expect(formatPrice("1250.50", "INR")).toContain("1,250.50");
    expect(formatPrice("49.99", "USD")).toContain("49.99");
    expect(formatPrice("99.00", "EUR")).toContain("99.00");
  });
});
