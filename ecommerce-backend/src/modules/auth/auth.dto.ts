import { UserResponseDTO, toUserResponseDTO } from "../users/users.dto";
import { APP_CONSTANTS } from "../../common/constants";

export interface AuthSessionDTO {
  user: UserResponseDTO;
  accessToken: string;
  refreshToken: string;
  tokenType: typeof APP_CONSTANTS.BEARER_TOKEN_TYPE;
  expiresIn: number;
}

export type AuthSessionResponseDTO = Omit<AuthSessionDTO, "refreshToken">;

export function toAuthSessionDTO(
  user: UserResponseDTO,
  accessToken: string,
  refreshToken: string,
  expiresIn: number,
): AuthSessionDTO {
  return {
    user: toUserResponseDTO(user),
    accessToken,
    refreshToken,
    tokenType: APP_CONSTANTS.BEARER_TOKEN_TYPE,
    expiresIn,
  };
}

export function toAuthSessionResponseDTO(
  session: AuthSessionDTO,
): AuthSessionResponseDTO {
  return {
    user: session.user,
    accessToken: session.accessToken,
    tokenType: session.tokenType,
    expiresIn: session.expiresIn,
  };
}
