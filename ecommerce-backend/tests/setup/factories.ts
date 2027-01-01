import { AddressType, UserStatus } from "../../generated/prisma";
import {
  AddressResponseDTO,
  UserResponseDTO,
} from "../../src/modules/users/users.dto";
import { UserForAuth } from "../../src/modules/users/user.select";
import { ROLES } from "../../src/common/constants";

const fixtureDate = new Date("2025-01-01T00:00:00.000Z");

export function createUserFixture(
  overrides: Partial<UserResponseDTO> = {},
): UserResponseDTO {
  return {
    id: "user-test-id",
    firstName: "Test",
    lastName: "Test",
    email: "user@example.test",
    phone: "+15551234567",
    status: UserStatus.ACTIVE,
    emailVerified: false,
    emailVerifiedAt: null,
    phoneVerified: false,
    phoneVerifiedAt: null,
    avatarUrl: null,
    createdAt: fixtureDate,
    updatedAt: fixtureDate,
    ...overrides,
  };
}

export function createAuthUserFixture(
  overrides: Partial<UserForAuth> = {},
): UserForAuth {
  return {
    ...createUserFixture(),
    passwordHash: "stored-password-hash",
    roles: [{ role: { name: ROLES.USER } }],
    ...overrides,
  };
}

export function createAddressFixture(
  overrides: Partial<AddressResponseDTO> = {},
): AddressResponseDTO {
  return {
    id: "address-test-id",
    type: AddressType.HOME,
    fullName: "Test User",
    phone: "+15551234567",
    addressLine1: "123 Example Street",
    addressLine2: null,
    landmark: null,
    city: "Example City",
    state: "Example State",
    country: "India",
    postalCode: "12345",
    isDefault: false,
    createdAt: fixtureDate,
    updatedAt: fixtureDate,
    ...overrides,
  };
}
