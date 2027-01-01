export interface AuthUser {
  id: string;
  firstName: string;
  lastName: string | null;
  email: string;
  phone: string | null;
  status: string;
  emailVerified?: boolean;
  emailVerifiedAt: string | null;
  phoneVerified?: boolean;
  phoneVerifiedAt: string | null;
  avatarUrl: string | null;
  createdAt: string;
  updatedAt: string;
  roles?: UserRole[];
  addresses?: Address[];
}

export interface AuthSession {
  user: AuthUser;
  accessToken: string;
  tokenType: "Bearer";
  expiresIn: number;
}

export interface UserRole {
  userId: string;
  roleId: string;
  assignedAt: string;
  role: {
    id: string;
    name: string;
    description: string | null;
    permissions: Array<{
      id: string;
      key: string;
      description: string | null;
    }>;
  };
}

export interface Address {
  id: string;
  type: AddressType;
  fullName: string;
  phone: string;
  addressLine1: string;
  addressLine2: string | null;
  landmark: string | null;
  city: string;
  state: string;
  country: string;
  postalCode: string;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export type AddressType = "HOME" | "WORK" | "OTHER";

export interface UpdateProfileRequest {
  firstName?: string;
  lastName?: string | null;
  phone?: string | null;
  avatarUrl?: string | null;
}

export interface AddressInput {
  type: AddressType;
  fullName: string;
  phone: string;
  addressLine1: string;
  addressLine2: string | null;
  landmark: string | null;
  city: string;
  state: string;
  country: string;
  postalCode: string;
  isDefault: boolean;
}

export interface DeleteAddressResponse {
  success: boolean;
  message: string;
  data: null;
}

export interface UserProfile extends AuthUser {
  roles: UserRole[];
  addresses: Address[];
}

export interface RegisterRequest {
  firstName: string;
  lastName?: string;
  email: string;
  phone?: string;
  password: string;
}

export type LoginRequest =
  | { email: string; password: string }
  | { phone: string; password: string };

export type VerificationChannel = "EMAIL" | "PHONE";

export interface SendVerificationResponse {
  channel: VerificationChannel;
  maskedDestination: string;
  expiresInSeconds: number;
  resendCooldownSeconds: number;
  message: string;
}

export interface VerifyOtpResponse {
  channel: VerificationChannel;
  verified: true;
  verifiedAt: string;
  message: string;
  user: AuthUser;
}

export interface VerifyOtpRequest {
  otp: string;
}

export interface SendPhoneVerificationRequest {
  phone?: string;
}
