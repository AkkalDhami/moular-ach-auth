import { ApiError } from "#utils/api-error.js";
import {
  OTP_MAX_ATTEMPTS,
  MAX_SESSIONS_LIMIT,
  SESSION_EXPIRY,
  RESET_PASSWORD_TOKEN_EXPIRY,
  CHANGE_PASSWORD_TOKEN_EXPIRY,
  otpTypes,
  OTP_CODE_LENGTH,
  OTP_CODE_EXPIRY,
  NEXT_OTP_DELAY,
} from "#constants/auth-constants.js";
import User, { IUser } from "../user/user.model";
import Otp from "./otp.model";
import {
  generateHashedToken,
  generateOtp,
  generateRandomToken,
  generateToken,
} from "./auth.helper";
import Session from "./session.model";
import { logger } from "#utils/logger.js";
import { sendNewDeviceLoginAlertEmail } from "./email.helper";

type VerifyOtpPayload = {
  email: string;
  otpCode: string;
  otpType: otpTypes;
};

type VerifyOtpContext = {
  ip: string;
  userAgent: string;
  setAuthCookie?: (token: string) => void;
};

type SendOtpPayload = {
  email: string;
  otpType: otpTypes;
};

export class OtpService {
  async sendOtp(payload: SendOtpPayload): Promise<{ message: string }> {
    const { email, otpType } = payload;

    const user = await User.findOne({ email });
    if (!user) {
      throw ApiError.unauthorized("User not found");
    }

    if (user.lockUntil && user.lockUntil > new Date()) {
      const minutes = Math.ceil(
        (user.lockUntil.getTime() - Date.now()) / 60000
      );
      throw ApiError.badRequest(
        `Your account has been locked. Try again in ${minutes} minutes.`
      );
    }

    const existingOtp = await Otp.findOne({ email, otpType }).sort({
      createdAt: -1,
    });

    if (
      existingOtp &&
      existingOtp.nextResendAllowedAt &&
      existingOtp.nextResendAllowedAt > new Date()
    ) {
      const remainingSeconds = Math.ceil(
        (existingOtp.nextResendAllowedAt.getTime() - Date.now()) / 1000
      );

      throw ApiError.badRequest(
        `Please wait ${remainingSeconds} seconds before requesting another OTP`
      );
    }

    const otp = generateOtp(OTP_CODE_LENGTH, OTP_CODE_EXPIRY);
    logger.info(`Generated OTP for ${email}: ${otp.code}`);

    const nextResendAllowedAt = new Date(Date.now() + NEXT_OTP_DELAY);

    await Otp.create({
      email,
      otpType,
      otpHashCode: otp.hashCode,
      attempts: 0,
      isVerified: false,
      expiresAt: otp.expiresAt,
      nextResendAllowedAt,
    });

    if (existingOtp) {
      existingOtp.nextResendAllowedAt = nextResendAllowedAt;
      await existingOtp.save();
    }

    // Email sending is intentionally outside core logic
    if (otpType === "email-verification") {
      // await sendEmail(email, "Verify your email", `<p>OTP: ${otp.code}</p>`);
    }

    if (otpType === "password-reset") {
      // await sendEmail(email, "Reset password OTP", `<p>OTP: ${otp.code}</p>`);
    }

    if (otpType === "password-change") {
      // await sendEmail(email, "Change password OTP", `<p>OTP: ${otp.code}</p>`);
    }

    return {
      message: `OTP sent to ${email} successfully!`,
    };
  }

  async verifyOtp(
    payload: VerifyOtpPayload,
    context: VerifyOtpContext
  ): Promise<{
    message: string;
    data?: unknown;
  }> {
    const { email, otpCode, otpType } = payload;

    const user = await User.findOne({ email });
    if (!user) {
      throw ApiError.notFound("User not found");
    }

    if (user.lockUntil && user.lockUntil > new Date()) {
      const minutes = Math.ceil(
        (user.lockUntil.getTime() - Date.now()) / 60000
      );
      throw ApiError.badRequest(
        `Your account has been locked. Try again in ${minutes} minutes.`
      );
    }

    const otp = await Otp.findOne({
      email,
      otpType,
      isVerified: false,
      expiresAt: { $gt: new Date() },
    }).sort({ createdAt: -1 });

    if (!otp) {
      throw ApiError.badRequest("Invalid or expired OTP");
    }

    if (otp.attempts >= OTP_MAX_ATTEMPTS) {
      throw ApiError.badRequest("Maximum OTP attempts reached");
    }

    const hashedOtp = generateHashedToken(String(otpCode));

    if (otp.otpHashCode !== hashedOtp) {
      await Otp.updateOne({ _id: otp._id }, { $inc: { attempts: 1 } });
      throw ApiError.badRequest("Invalid OTP code");
    }

    otp.isVerified = true;
    await otp.save();

    await Otp.deleteMany({ expiresAt: { $lt: new Date() } });

    if (otp.otpType === "signin") {
      return this.handleSignin(user, context);
    }

    if (otp.otpType === "email-verification") {
      return this.handleEmailVerification(user, context);
    }

    if (otp.otpType === "password-reset") {
      return this.handlePasswordReset(user, context);
    }

    if (otp.otpType === "password-change") {
      return this.handlePasswordChange(user, context);
    }

    return { message: "OTP verified successfully" };
  }

  private async handleSignin(user: any, context: VerifyOtpContext) {
    await this.handleEmailVerification(user, context);
    return { message: "OTP verified and user signed in successfully" };
  }

  private async handleEmailVerification(user: any, context: VerifyOtpContext) {
    if (!user.isEmailVerified) {
      user.isEmailVerified = true;
      await user.save();
    }
    const existingDevice = await Session.findOne({
      userId: user._id,
      userAgent: context.userAgent,
    });

    const isNewDevice = !existingDevice;

    if (isNewDevice) {
      logger.warn(
        `New device login detected for user ${user.email}: ${context.ip} - ${context.userAgent}`
      );
      // await sendNewDeviceLoginAlertEmail({
      //   ip: context.ip || "unknown",
      //   userAgent: context.userAgent || "unknown",
      //   loginTime: new Date().toDateString(),
      //   email: user.email,
      //   securityLink: "",
      // });
    }

    const token = generateToken();
    const hashedToken = generateHashedToken(token);

    const activeSessions = await Session.countDocuments({
      userId: user._id,
      isActive: true,
    });

    if (activeSessions >= MAX_SESSIONS_LIMIT) {
      await Session.findOneAndUpdate(
        { userId: user._id, isActive: true },
        { isActive: false },
        { sort: { lastUsedAt: 1 } }
      );
    }

    await new Session({
      userId: user._id,
      ip: context.ip,
      userAgent: context.userAgent,
      tokenHash: hashedToken,
      expiresAt: new Date(Date.now() + SESSION_EXPIRY),
    }).save();

    context.setAuthCookie?.(token);

    await User.updateOne(
      { _id: user._id },
      {
        $set: { lastLogin: new Date(), failedLoginAttempts: 0 },
        $unset: { lockUntil: 1 },
      }
    );

    return {
      message: "OTP verified and user logged in successfully",
    };
  }

  private handlePasswordReset(user: IUser, context: VerifyOtpContext) {
    const { hashedToken: hashedResetPasswordToken } = generateRandomToken(
      user._id.toString()
    );
    const resetPasswordExpiry = new Date(
      Date.now() + RESET_PASSWORD_TOKEN_EXPIRY
    );

    context.setAuthCookie?.(hashedResetPasswordToken);

    return {
      message: "OTP verified successfully",
      data: {
        hashedResetPasswordToken,
        resetPasswordExpiry,
      },
    };
  }

  private handlePasswordChange(user: IUser, context: VerifyOtpContext) {
    const { hashedToken: hashedChangePasswordToken } = generateRandomToken(
      user._id.toString()
    );
    const expiry = new Date(Date.now() + CHANGE_PASSWORD_TOKEN_EXPIRY);

    context.setAuthCookie?.(hashedChangePasswordToken);

    return {
      message: "OTP verified successfully",
      data: {
        hashedChangePasswordToken,
        changePasswordExpiry: expiry,
      },
    };
  }
}
