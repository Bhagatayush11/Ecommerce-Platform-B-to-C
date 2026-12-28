import { describe, expect, it } from "vitest";
import { PAYMENT_PROVIDERS } from "../../../src/common/constants";
import {
  assertProviderSupportsCurrency,
  decimalStringsEqual,
  decimalToMinorUnits,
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
});
