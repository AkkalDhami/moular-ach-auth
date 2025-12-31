import { Response } from "express";
import {
  CHANGE_PASSWORD_TOKEN_EXPIRY,
  otpTypes,
  RESET_PASSWORD_TOKEN_EXPIRY,
  SESSION_EXPIRY,
} from "#constants/auth-constants.js";
import { env } from "#configs/env.js";
import { ICookie } from "./auth.types";

const isProduction = env.NODE_ENV === "production";

export const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: isProduction,
  sameSite: isProduction ? ("none" as const) : ("lax" as const),
  path: "/",
};

export function setCookie({
  cookie,
  res,
  token,
  maxAge = SESSION_EXPIRY,
}: ICookie) {
  res.cookie(cookie, token, {
    ...COOKIE_OPTIONS,
    maxAge,
  });
}

export function clearCookie(res: Response, cookie: string = "sid") {
  res.clearCookie(cookie, COOKIE_OPTIONS);
}

export const OTP_COOKIE_CONFIG: Record<
  otpTypes,
  { cookie: string; maxAge: number }
> = {
  signin: {
    cookie: "sid",
    maxAge: SESSION_EXPIRY,
  },
  "email-verification": {
    cookie: "sid",
    maxAge: SESSION_EXPIRY,
  },
  "password-reset": {
    cookie: "hashedResetPasswordToken",
    maxAge: RESET_PASSWORD_TOKEN_EXPIRY,
  },
  "password-change": {
    cookie: "hashedChangePasswordToken",
    maxAge: CHANGE_PASSWORD_TOKEN_EXPIRY,
  },
};
