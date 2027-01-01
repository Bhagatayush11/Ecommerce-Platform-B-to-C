import { NextFunction, Request, Response } from "express";
import { AppError } from "../../common/errors/app-error";
import { unauthorized } from "../../common/errors/http-errors";
import { AUTH_ERROR_MESSAGES, HTTP_STATUS } from "../../common/constants";
import { env } from "../../config/env";
import { AuthService } from "./auth.service";
import {
  LoginInput,
  RefreshTokenInput,
  RegisterInput,
  SendPhoneVerificationInput,
  VerifyOtpInput,
} from "./auth.validation";
import { AuthRequestMetadata } from "./auth.types";
import type { VerificationService } from "./verification.service";
import {
  AuthSessionDTO,
  toAuthSessionResponseDTO,
} from "./auth.dto";

const REFRESH_TOKEN_COOKIE_NAME = "ecommerce_refresh_token";
const REFRESH_TOKEN_COOKIE_PATH = "/api/auth";
const DAY_IN_MS = 24 * 60 * 60 * 1000;

function getRefreshTokenCookieOptions() {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: REFRESH_TOKEN_COOKIE_PATH,
  };
}

function getRefreshToken(req: Request, bodyToken?: string): string | undefined {
  const cookieHeader = req.headers.cookie;
  if (cookieHeader) {
    for (const cookie of cookieHeader.split(";")) {
      const separatorIndex = cookie.indexOf("=");
      if (separatorIndex < 0) continue;

      const name = cookie.slice(0, separatorIndex).trim();
      const value = cookie.slice(separatorIndex + 1).trim();
      if (name === REFRESH_TOKEN_COOKIE_NAME && value) return value;
    }
  }

  return bodyToken;
}

function setSessionResponse(
  res: Response,
  statusCode: number,
  session: AuthSessionDTO,
) {
  res.cookie(REFRESH_TOKEN_COOKIE_NAME, session.refreshToken, {
    ...getRefreshTokenCookieOptions(),
    maxAge: env.REFRESH_TOKEN_TTL_DAYS * DAY_IN_MS,
  });
  res.setHeader("Cache-Control", "no-store");
  return res.status(statusCode).json(toAuthSessionResponseDTO(session));
}

function clearRefreshTokenCookie(res: Response) {
  res.clearCookie(
    REFRESH_TOKEN_COOKIE_NAME,
    getRefreshTokenCookieOptions(),
  );
}

function clearCookieForUnauthorizedError(res: Response, error: unknown) {
  if (error instanceof AppError && error.statusCode === HTTP_STATUS.UNAUTHORIZED) {
    clearRefreshTokenCookie(res);
  }
}

export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly verification?: VerificationService,
  ) {}

  private getAuthenticatedUserId(req: Request): string {
    if (!req.user?.id) {
      throw unauthorized(AUTH_ERROR_MESSAGES.AUTHENTICATION_REQUIRED);
    }
    return req.user.id;
  }

  private getVerificationService(): VerificationService {
    if (!this.verification) {
      throw new Error("VerificationService is not configured");
    }
    return this.verification;
  }

  private getRequestMetadata(req: Request): AuthRequestMetadata {
    return {
      userAgent: req.get("user-agent") ?? null,
      ipAddress: req.ip ?? null,
    };
  }

  register = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = req.body as RegisterInput;
      const session = await this.auth.register(
        input,
        this.getRequestMetadata(req),
      );
      setSessionResponse(res, HTTP_STATUS.CREATED, session);
    } catch (error) {
      next(error);
    }
  };

  login = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = req.body as LoginInput;
      const session = await this.auth.login(
        input,
        this.getRequestMetadata(req),
      );
      setSessionResponse(res, HTTP_STATUS.OK, session);
    } catch (error) {
      next(error);
    }
  };

  refresh = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { refreshToken } = req.body as RefreshTokenInput;
      const token = getRefreshToken(req, refreshToken);
      if (!token) throw unauthorized(AUTH_ERROR_MESSAGES.INVALID_REFRESH_TOKEN);

      const session = await this.auth.refresh(
        token,
        this.getRequestMetadata(req),
      );
      setSessionResponse(res, HTTP_STATUS.OK, session);
    } catch (error) {
      clearCookieForUnauthorizedError(res, error);
      next(error);
    }
  };

  logout = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { refreshToken } = req.body as RefreshTokenInput;
      const token = getRefreshToken(req, refreshToken);
      if (token) await this.auth.logout(token);
      clearRefreshTokenCookie(res);
      res.status(HTTP_STATUS.NO_CONTENT).send();
    } catch (error) {
      clearCookieForUnauthorizedError(res, error);
      next(error);
    }
  };

  sendEmailVerification = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const result = await this.getVerificationService().sendEmailVerification(
        this.getAuthenticatedUserId(req),
        this.getRequestMetadata(req),
      );
      res.setHeader("Cache-Control", "no-store");
      res.status(HTTP_STATUS.OK).json(result);
    } catch (error) {
      next(error);
    }
  };

  verifyEmail = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { otp } = req.body as VerifyOtpInput;
      const result = await this.getVerificationService().verifyEmailOtp(
        this.getAuthenticatedUserId(req),
        otp,
        this.getRequestMetadata(req),
      );
      res.setHeader("Cache-Control", "no-store");
      res.status(HTTP_STATUS.OK).json(result);
    } catch (error) {
      next(error);
    }
  };

  sendPhoneVerification = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const { phone } = req.body as SendPhoneVerificationInput;
      const result = await this.getVerificationService().sendPhoneVerification(
        this.getAuthenticatedUserId(req),
        phone,
        this.getRequestMetadata(req),
      );
      res.setHeader("Cache-Control", "no-store");
      res.status(HTTP_STATUS.OK).json(result);
    } catch (error) {
      next(error);
    }
  };

  verifyPhone = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { otp } = req.body as VerifyOtpInput;
      const result = await this.getVerificationService().verifyPhoneOtp(
        this.getAuthenticatedUserId(req),
        otp,
        this.getRequestMetadata(req),
      );
      res.setHeader("Cache-Control", "no-store");
      res.status(HTTP_STATUS.OK).json(result);
    } catch (error) {
      next(error);
    }
  };
}