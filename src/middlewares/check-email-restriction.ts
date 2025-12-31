import { ApiError } from "#utils/api-error.js";
import { logger } from "#utils/logger.js";
import { NextFunction, Response } from "express";
import User from "../modules/user/user.model";
import { UserRequest } from "../modules/user/user.types";

export async function checkEmailRestriction(
  req: UserRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const user = await User.findById(req.user?._id);
    if (!user) {
      return ApiError.unauthorized("User not found");
    }

    if (user?.isDeleted || user?.deletedAt) {
      return ApiError.badRequest("Your account has been deactivated.");
    }

    if (user.lockUntil && new Date(user.lockUntil) > new Date()) {
      return ApiError.badRequest(
        `Your account has been locked. Please try again after ${Math.ceil(
          (user.lockUntil.getTime() - Date.now()) / (1000 * 60)
        )} minutes.`
      );
    }

    if (!user.isEmailVerified) {
      return ApiError.badRequest(
        "Email not verified!, Please verify your email"
      );
    }

    return next();
  } catch (err: any) {
    logger.error(err?.message);
    return ApiError.server("Something went wrong");
  }
}
