import { describe, expect, it } from "vitest";
import { AddressType } from "../../../generated/prisma";
import { createAddressSchema } from "../../../src/modules/users/users.validation";

const addressInput = {
  fullName: "Test Customer",
  phone: "+15551234567",
  addressLine1: "123 Example Street",
  city: "Example City",
  state: "Example State",
  postalCode: "12345",
};

describe("createAddressSchema", () => {
  it("applies API defaults and rejects ownership fields", () => {
    const result = createAddressSchema.safeParse(addressInput);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toMatchObject({
        type: AddressType.HOME,
        country: "India",
        isDefault: false,
      });
    }

    expect(
      createAddressSchema.safeParse({
        ...addressInput,
        userId: "another-user",
      }).success,
    ).toBe(false);
  });

  it("rejects landmarks larger than the database column", () => {
    expect(
      createAddressSchema.safeParse({
        ...addressInput,
        landmark: "L".repeat(151),
      }).success,
    ).toBe(false);
  });
});
