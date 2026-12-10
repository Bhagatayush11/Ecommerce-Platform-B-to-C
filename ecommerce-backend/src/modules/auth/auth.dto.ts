import { UserResponseDTO, toUserResponseDTO } from "../users/users.dto";

export interface AuthSessionDTO {
  user: UserResponseDTO;
  accessToken: string;
  refreshToken: string;
  tokenType: "Bearer";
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
    tokenType: "Bearer",
    expiresIn,
  };
}
