import { UserResponseDTO, toUserResponseDTO } from "../users/users.dto";
import { APP_CONSTANTS } from "../../common/constants";

export interface AuthSessionDTO {
  user: UserResponseDTO;
  accessToken: string;
  refreshToken: string;
  tokenType: typeof APP_CONSTANTS.BEARER_TOKEN_TYPE;
  expiresIn: number;
}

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
