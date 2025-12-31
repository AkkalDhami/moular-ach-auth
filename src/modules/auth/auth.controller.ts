import { NextFunction, Request, Response } from "express";
import { ApiResponse } from "#utils/api-response.js";
import { AsyncHandler } from "#utils/async-handler.js";
import { AuthService } from "./auth.service";
import { ApiError } from "#utils/api-error.js";
import { OtpService } from "./otp.service";
import { clearCookie, OTP_COOKIE_CONFIG, setCookie } from "./cookie.helper";
import { AuthenticatedRequest } from "../user/user.types";
import {
  ResetPasswordPayload,
  SendOtpPayload,
  VerifyOtpPayload,
} from "./auth.validation";
import {
  RESET_PASSWORD_TOKEN_EXPIRY,
  SESSION_EXPIRY,
} from "#constants/auth-constants.js";
import { UserService } from "../user/user.service";
import googleClient from "#configs/google.js";
import { env } from "#configs/env.js";
import { SocialAuthService } from "./social-auth.service";

const authService = new AuthService();
const otpService = new OtpService();
const socialAuthService = new SocialAuthService();

//? Send OTP
export const sendOtp = AsyncHandler(async (req, res) => {
  const data: SendOtpPayload = req.body;
  await otpService.sendOtp(data);
  return ApiResponse.Ok(res, `OTP sent to ${data.email} successfully`);
});

//? Verify OTP
export const verifyOtp = AsyncHandler(async (req, res) => {
  const data: VerifyOtpPayload = req.body;
  const userAgent =
    req.get("user-agent") || req.headers["user-agent"] || "unknown";
  const cookieConfig = OTP_COOKIE_CONFIG[data.otpType];

  if (!cookieConfig) {
    throw ApiError.badRequest("Invalid OTP type");
  }

  const response = await otpService.verifyOtp(data, {
    ip: req.ip || "unknown",
    userAgent,
    setAuthCookie: (token) =>
      setCookie({
        res,
        cookie: cookieConfig.cookie,
        token,
        maxAge: cookieConfig.maxAge,
      }),
  });

  return ApiResponse.Ok(res, response.message, response.data);
});

//? Signup User
export const signupUser = AsyncHandler(
  async (req: Request, res: Response, next: NextFunction) => {
    if (!req?.body) {
      return ApiError.validation("Invalid request data");
    }

    const { name, email, password, role = "user" } = req.body;
    if (!name || !email || !password) {
      throw ApiError.validation("Name, email and password are required");
    }

    const newUser = await authService.signupUser({
      name,
      email,
      password,
      role,
    });

    return ApiResponse.Created(res, "User registered successfully", {
      _id: newUser._id,
      name: newUser.name,
      email: newUser.email,
      role: newUser.role,
    });
  }
);

//? Login User
export const signinUser = AsyncHandler(
  async (req: Request, res: Response, next: NextFunction) => {
    if (!req?.body) {
      return ApiError.validation("Invalid request data");
    }
    const { email, password } = req.body;
    if (!email || !password) {
      throw ApiError.validation("Email and password are required");
    }

    const user = await authService.signinUser({ email, password });

    const result = await otpService.sendOtp({
      email: user?.email || email,
      otpType: "signin",
    });

    return ApiResponse.Ok(
      res,
      result.message ||
        "OTP sent to your email. Verify it to activate your account."
    );
  }
);

//? Reset Password
export const resetPassword = AsyncHandler(
  async (req: AuthenticatedRequest, res) => {
    const result: ResetPasswordPayload = req.body;

    await authService.resetPassword({
      email: result.email,
      newPassword: result.newPassword,
      hashedResetPasswordToken: req.cookies?.hashedResetPasswordToken,
    });

    clearCookie(res, "hashedResetPasswordToken");

    return ApiResponse.Ok(res, "Password reset successfully");
  }
);

//? Change Password
export const changePassword = AsyncHandler(
  async (req: AuthenticatedRequest, res) => {
    const userId = req.user?._id;
    if (!userId) {
      throw ApiError.unauthorized("Unauthorized access");
    }

    const user = await new UserService().getUserById(userId.toString());
    if (!user) {
      throw ApiError.unauthorized("Unauthorized access");
    }

    await authService.changePassword({
      userId: userId.toString(),
      sessionId: req.cookies?.sid,
      oldPassword: req.body.oldPassword,
      newPassword: req.body.newPassword,
    });

    return ApiResponse.Ok(res, "Password changed successfully");
  }
);

//? Get Google Auth Consent Screen
export const getGoogleAuthConsentScreen = AsyncHandler(
  async (req: Request, res: Response, next: NextFunction) => {
    const url = googleClient.generateAuthUrl({
      access_type: "offline",
      prompt: "consent",
      scope: ["openid", "email", "profile"],
      redirect_uri: env.GOOGLE_REDIRECT_URI,
    });

    return res.redirect(url);
  }
);

//? Google Auth Callback
export const googleAuthCallbackHandler = AsyncHandler(
  async (req: Request, res) => {
    const code = req.query.code as string | undefined;

    const { user, isNewUser } = await socialAuthService.googleCallback(code!);

    return ApiResponse.Ok(res, "User signed in successfully", {
      name: user.name,
      email: user.email,
      role: user.role,
      isEmailVerified: user.isEmailVerified,
      provider: user.provider,
      isNewUser,
    });
  }
);
