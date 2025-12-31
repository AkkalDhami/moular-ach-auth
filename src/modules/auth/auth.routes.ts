import { validateRequest } from "#middlewares/validate-request.js";
import { Router } from "express";
import {
  ChangePasswordSchema,
  RequestOtpSchema,
  ResetPasswordSchema,
  SigninSchema,
  SignupSchema,
  VerifyOtpSchema,
} from "./auth.validation";
import {
  changePassword,
  getGoogleAuthConsentScreen,
  resetPassword,
  sendOtp,
  signinUser,
  signupUser,
  verifyOtp,
} from "./auth.controller";
import {
  changePasswordLimiter,
  otpRequestLimiter,
  otpVerificationLimiter,
  resetPasswordLimiter,
  signinLimiter,
  signupLimiter,
} from "#lib/rate-limiter.js";
import { isAuthenticated } from "#middlewares/verify-authentication.js";
import { checkEmailRestriction } from "#middlewares/check-email-restriction.js";

const router = Router();

router.post(
  "/request-otp",
  validateRequest(RequestOtpSchema),
  otpRequestLimiter,
  sendOtp
);

router.post(
  "/verify-otp",
  validateRequest(VerifyOtpSchema),
  otpVerificationLimiter,
  verifyOtp
);

router.post(
  "/signup",
  validateRequest(SignupSchema),
  signupLimiter,
  signupUser
);

router.post(
  "/signin",
  validateRequest(SigninSchema),
  signinLimiter,
  signinUser
);

router.post(
  "/reset-password",
  validateRequest(ResetPasswordSchema),
  resetPasswordLimiter,
  resetPassword
);

router.post(
  "/change-password",
  isAuthenticated,
  validateRequest(ChangePasswordSchema),
  changePasswordLimiter,
  checkEmailRestriction,
  changePassword
);

router.get("/google", getGoogleAuthConsentScreen);


export default router;
