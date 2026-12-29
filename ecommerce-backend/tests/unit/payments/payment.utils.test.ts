import { describe, expect, it } from "vitest";
import {
  PAYMENT_ACTOR_TYPES,
  PAYMENT_PROVIDERS,
  formatPaymentActorLabel,
} from "../../../src/common/constants";
import {
  assertProviderSupportsCurrency,
  decimalStringsEqual,
  decimalToMinorUnits,
  extractProviderError,
  minorUnitsToDecimal,
} from "../../../src/modules/payments/payment.utils";

describe("payment.utils", () => {
  it("converts INR/USD decimals to minor units accurately without floating-point drift", () => {
    expect(decimalToMinorUnits("199.99", "INR")).toBe(19999n);
    expect(decimalToMinorUnits("19.90", "INR")).toBe(1990n);
    expect(decimalToMinorUnits("1.1", "USD")).toBe(110n);
    expect(minorUnitsToDecimal(19999, "INR")).toBe("199.99");
    expect(minorUnitsToDecimal(1990n, "USD")).toBe("19.90");
  });

  it("handles 0-decimal (JPY) and 3-decimal (BHD) currencies", () => {
    expect(decimalToMinorUnits("500", "JPY")).toBe(500n);
    expect(minorUnitsToDecimal(500, "JPY")).toBe("500");
    expect(() => decimalToMinorUnits("500.5", "JPY")).toThrow();

    expect(decimalToMinorUnits("12.345", "BHD")).toBe(12345n);
    expect(minorUnitsToDecimal(12345, "BHD")).toBe("12.345");
  });

  it("compares normalized decimal strings accurately", () => {
    expect(decimalStringsEqual("100.00", "100", "INR")).toBe(true);
    expect(decimalStringsEqual("100.01", "100.00", "INR")).toBe(false);
  });

  it("rejects zero, negative, malformed amounts, and unsupported currencies", () => {
    expect(() => decimalToMinorUnits("0.00", "INR")).toThrow();
    expect(() => decimalToMinorUnits("-10.00", "INR")).toThrow();
    expect(() => decimalToMinorUnits("abc", "INR")).toThrow();
    expect(() =>
      assertProviderSupportsCurrency(PAYMENT_PROVIDERS.PAYPAL, "INR"),
    ).toThrow();
    expect(() =>
      assertProviderSupportsCurrency(PAYMENT_PROVIDERS.RAZORPAY, "INR"),
    ).not.toThrow();
  });

  it("extracts safe structured details from Razorpay plain-object and standard errors", () => {
    expect(
      extractProviderError({
        statusCode: 400,
        error: {
          code: "BAD_REQUEST_ERROR",
          description: "The refund amount cannot exceed the payment amount",
        },
      }),
    ).toEqual({
      code: "BAD_REQUEST_ERROR",
      message: "The refund amount cannot exceed the payment amount",
      statusCode: 400,
    });

    expect(extractProviderError(new Error("Network timeout"))).toEqual({
      code: null,
      message: "Network timeout",
      statusCode: null,
    });

    expect(extractProviderError("unexpected")).toEqual({
      code: null,
      message: "Provider request failed",
      statusCode: null,
    });
  });

  it("formats actor labels without exposing SYSTEM", () => {
    expect(
      formatPaymentActorLabel(
        PAYMENT_ACTOR_TYPES.CUSTOMER,
        PAYMENT_PROVIDERS.RAZORPAY,
      ),
    ).toBe("Customer");
    expect(
      formatPaymentActorLabel(
        PAYMENT_ACTOR_TYPES.ADMIN,
        PAYMENT_PROVIDERS.RAZORPAY,
      ),
    ).toBe("Admin");
    expect(
      formatPaymentActorLabel(
        PAYMENT_ACTOR_TYPES.PROVIDER,
        PAYMENT_PROVIDERS.RAZORPAY,
      ),
    ).toBe("Razorpay");
    expect(
      formatPaymentActorLabel(
        PAYMENT_ACTOR_TYPES.SYSTEM,
        PAYMENT_PROVIDERS.STRIPE,
      ),
    ).toBe("Stripe");
    expect(
      formatPaymentActorLabel(
        PAYMENT_ACTOR_TYPES.WEBHOOK,
        PAYMENT_PROVIDERS.PAYPAL,
      ),
    ).toBe("PayPal Webhook");
  });
});
