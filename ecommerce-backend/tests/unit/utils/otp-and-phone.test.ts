import { describe, expect, it } from "vitest";
import {
  generateOtp,
  hashOtp,
  maskDestination,
  verifyOtpHash,
} from "../../../src/common/utils/otp";
import {
  isValidE164Phone,
  normalizePhoneNumber,
} from "../../../src/common/utils/phone";

describe("OTP utilities", () => {
  it("generates a 6-digit numeric OTP by default", () => {
    const otp = generateOtp();
    expect(otp).toMatch(/^\d{6}$/);
  });

  it("generates OTPs of configured length", () => {
    expect(generateOtp(4)).toMatch(/^\d{4}$/);
    expect(generateOtp(8)).toMatch(/^\d{8}$/);
  });

  it("rejects out-of-range OTP length", () => {
    expect(() => generateOtp(3)).toThrow(RangeError);
    expect(() => generateOtp(11)).toThrow(RangeError);
  });

  it("hashes OTP deterministically per channel and destination", () => {
    const hashA = hashOtp("123456", "EMAIL", "user@example.com");
    const hashB = hashOtp("123456", "EMAIL", "user@example.com");
    const hashOtherEmail = hashOtp("123456", "EMAIL", "other@example.com");
    const hashOtherChannel = hashOtp("123456", "PHONE", "user@example.com");

    expect(hashA).toBe(hashB);
    expect(hashA).not.toBe("123456");
    expect(hashA).not.toBe(hashOtherEmail);
    expect(hashA).not.toBe(hashOtherChannel);
  });

  it("verifies OTP hashes securely and rejects mismatches", () => {
    const hash = hashOtp("654321", "PHONE", "+919876543210");
    expect(verifyOtpHash("654321", "PHONE", "+919876543210", hash)).toBe(true);
    expect(verifyOtpHash("654320", "PHONE", "+919876543210", hash)).toBe(false);
    expect(verifyOtpHash("654321", "EMAIL", "+919876543210", hash)).toBe(false);
  });

  it("masks email and phone destinations safely", () => {
    expect(maskDestination("EMAIL", "aarav@example.com")).toBe(
      "aa***@example.com",
    );
    expect(maskDestination("PHONE", "+919876543210")).toMatch(
      /^\+91\*+3210$/,
    );
  });
});

describe("Phone normalization utilities", () => {
  it("normalizes local digits with default country code", () => {
    expect(normalizePhoneNumber("9876543210", "+91")).toBe("+919876543210");
  });

  it("strips spaces, dashes, and parentheses from international numbers", () => {
    expect(normalizePhoneNumber("+91 (987) 654-3210")).toBe("+919876543210");
  });

  it("converts 00 international prefix to +", () => {
    expect(normalizePhoneNumber("00447911123456")).toBe("+447911123456");
  });

  it("rejects invalid phone numbers", () => {
    expect(() => normalizePhoneNumber("abc-123")).toThrow();
    expect(() => normalizePhoneNumber("12")).toThrow();
  });

  it("validates E.164 format", () => {
    expect(isValidE164Phone("+919876543210")).toBe(true);
    expect(isValidE164Phone("9876543210")).toBe(false);
  });
});
