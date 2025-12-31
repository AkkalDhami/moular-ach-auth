import { LOCK_TIME_MS, LOGIN_MAX_ATTEMPTS } from "#constants/auth-constants.js";
import { ApiError } from "#utils/api-error.js";
import User from "../user/user.model";
import {
  generateRandomToken,
  hashPassword,
  verifyPassword,
} from "./auth.helper";
import { ChangePasswordPayload, ResetPasswordPayload } from "./auth.types";
import Session from "./session.model";

export class AuthService {
  constructor() {}

  //* register a new user
  async signupUser(data: {
    name: string;
    email: string;
    password: string;
    role: string;
  }) {
    const { name, email, password, role } = data;

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      throw ApiError.conflict("User with this email already exists");
    }

    const hashedPassword = await hashPassword(password);

    const newUser = new User({
      name,
      email,
      password: hashedPassword,
      role,
    });

    await newUser.save();

    return newUser;
  }

  //* authenticate user
  async signinUser(data: { email: string; password: string }): Promise<any> {
    const { email, password } = data;
    const user = await User.findOne({ email }).select("+password");
    if (!user) {
      throw ApiError.unauthorized("Invalid email or password");
    }

    if (user?.isDeleted || user?.deletedAt) {
      throw ApiError.badRequest("Your account has been deactivated.");
    }

    if (user.lockUntil && new Date(user.lockUntil) > new Date()) {
      throw ApiError.badRequest(
        `Your account has been locked. Please try again after ${Math.ceil(
          (user.lockUntil.getTime() - Date.now()) / (1000 * 60)
        )} minutes.`
      );
    }

    const isPasswordValid = await verifyPassword(password, user.password);
    if (!isPasswordValid) {
      let lockUntil = null;

      let newAttempts = user.failedLoginAttempts + 1;

      if (newAttempts >= LOGIN_MAX_ATTEMPTS) {
        lockUntil = new Date(Date.now() + LOCK_TIME_MS);
      }

      await User.updateOne(
        { _id: user._id },
        { $set: { failedLoginAttempts: newAttempts, lockUntil } }
      );
      throw ApiError.unauthorized("Invalid email or password");
    }
    return user;
  }

  //* reset password
  async resetPassword(payload: ResetPasswordPayload): Promise<void> {
    const { email, newPassword, hashedResetPasswordToken } = payload;

    if (!email) {
      throw ApiError.badRequest("Email is required");
    }

    if (!hashedResetPasswordToken) {
      throw ApiError.badRequest("Invalid or expired reset password token");
    }

    const user = await User.findOne({ email }).select("+password");
    if (!user) {
      throw ApiError.notFound("User not found");
    }

    const { hashedToken } = generateRandomToken(user._id.toString());

    if (hashedResetPasswordToken !== hashedToken) {
      throw ApiError.badRequest("Invalid reset password token");
    }

    const isSamePassword = await verifyPassword(
      newPassword,
      user.password as string
    );

    if (isSamePassword) {
      throw ApiError.badRequest("New password cannot be same as old password");
    }

    user.password = await hashPassword(newPassword);
    await user.save();
  }

  //* change password
  async changePassword(payload: ChangePasswordPayload): Promise<void> {
    const {
      userId,
      oldPassword,
      newPassword,
      hashedChangePasswordToken,
      sessionId,
    } = payload;

    if (!oldPassword || !newPassword) {
      throw ApiError.badRequest("Old password and new password are required");
    }

    if (!hashedChangePasswordToken) {
      throw ApiError.badRequest(
        "Change password token not found. Please request OTP for change password"
      );
    }

    const user = await User.findById(userId).select("+password");
    if (!user) {
      throw ApiError.notFound("User not found");
    }

    const isOldPasswordValid = await verifyPassword(
      oldPassword,
      user.password as string
    );

    if (!isOldPasswordValid) {
      throw ApiError.badRequest("Invalid old password");
    }

    const isSamePassword = await verifyPassword(
      newPassword,
      user.password as string
    );

    if (isSamePassword) {
      throw ApiError.badRequest("New password cannot be same as old password");
    }

    user.password = await hashPassword(newPassword);
    await user.save();

    if (sessionId) {
      await Session.deleteOne({
        _id: sessionId,
        userId,
        isActive: true,
      });
    }
  }
}
