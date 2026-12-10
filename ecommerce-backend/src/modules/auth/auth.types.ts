import { z } from "zod";
import { loginSchema, registerSchema } from "./auth.validation";
import { UserResponseDTO } from "../users/users.dto";

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;

export interface AuthRequestMetadata {
  userAgent: string | null;
  ipAddress: string | null;
}

export interface RefreshTokenInput {
  refreshToken: string;
}

export interface AuthSession {
  user: UserResponseDTO;
  accessToken: string;
  refreshToken: string;
  tokenType: "Bearer";
  expiresIn: number;
}