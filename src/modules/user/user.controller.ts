import { ApiError } from "#utils/api-error.js";
import { ApiResponse } from "#utils/api-response.js";
import { NextFunction, Response } from "express";
import { AuthenticatedRequest } from "./user.types";
import { AsyncHandler } from "#utils/async-handler.js";

import { UserService } from "./user.service";
import { clearCookie } from "../auth/cookie.helper";
import { DeleteAccountPayload, UpdateProfilePayload } from "./user.validation";

const userService = new UserService();

//? get profile
export const getUserProfile = AsyncHandler(
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const userId = req.user?._id;
    if (!userId) {
      throw ApiError.unauthorized("Unauthorized access");
    }
    const user = await userService.getUserById(userId.toString());
    if (!user) {
      throw ApiError.notFound("User not found");
    }
    return ApiResponse.Ok(res, "User profile fetched successfully", {
      user: {
        name: user.name,
        email: user.email,
        role: user.role,
        avatar: user.avatar,
        isEmailVerified: user.isEmailVerified,
        lastLoginAt: user.lastLoginAt,
        lockUntil: user.lockUntil,
      },
    });
  }
);

//? update profile
export const updateUserProfile = AsyncHandler(
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const userId = req.user?._id;
    if (!userId) {
      throw ApiError.unauthorized("Unauthorized access");
    }

    const user = await userService.getUserById(userId.toString());
    if (!user) {
      throw ApiError.notFound("User not found");
    }

    const data: UpdateProfilePayload = req.body;

    await userService.updateUserProfile({
      userId: req.user!._id.toString(),
      name: data.name,
      file: req.file,
    });

    return ApiResponse.Ok(res, "User profile updated successfully");
  }
);

//? get user sessions
export const getUserSessions = AsyncHandler(
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const userId = req.user?._id;
    if (!userId) {
      throw ApiError.unauthorized("Unauthorized access");
    }
    const user = await userService.getUserById(userId.toString());
    if (!user) {
      throw ApiError.unauthorized("Unauthorized access");
    }
    const sessions = await userService.getUserSessions(userId.toString());
    return ApiResponse.Ok(res, "User sessions fetched successfully", {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      avatar: user.avatar,
      isEmailVerified: user.isEmailVerified,
      lastLoginAt: user.lastLoginAt,
      lockUntil: user.lockUntil,
      sessions,
    });
  }
);

//? get user session
export const getUserSession = AsyncHandler(
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const userId = req.user?._id;
    const sessionId = req.params.sessionId;
    if (!userId || !sessionId) {
      throw ApiError.unauthorized("Unauthorized access");
    }
    const user = await userService.getUserById(userId.toString());
    if (!user) {
      throw ApiError.unauthorized("Unauthorized access");
    }
    const [session] = await userService.getSessionById(sessionId);
    if (!session) {
      throw ApiError.notFound("Session not found");
    }
    return ApiResponse.Ok(res, "User session fetched successfully", {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      avatar: user.avatar,
      isEmailVerified: user.isEmailVerified,
      lastLoginAt: user.lastLoginAt,
      lockUntil: user.lockUntil,
      session,
    });
  }
);

//? delete user session
export const deleteUserSession = AsyncHandler(
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const userId = req.user?._id;
    const sessionId = req.params.sessionId;
    if (!userId || !sessionId) {
      throw ApiError.unauthorized("Unauthorized access");
    }
    const user = await userService.getUserById(userId.toString());
    if (!user) {
      throw ApiError.unauthorized("Unauthorized access");
    }
    const [session] = await userService.getSessionById(sessionId);
    if (!session) {
      throw ApiError.notFound("Session not found");
    }
    clearCookie(res, "sid");
    await userService.deleteSessionById(sessionId);
    return ApiResponse.Ok(res, "User session deleted successfully", {});
  }
);

//? delete all user sessions
export const deleteAllUserSessions = AsyncHandler(
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const userId = req.user?._id;
    if (!userId) {
      throw ApiError.unauthorized("Unauthorized access");
    }
    const user = await userService.getUserById(userId.toString());
    if (!user) {
      throw ApiError.unauthorized("Unauthorized access");
    }
    await userService.deleteSessionsByUserId(userId.toString());

    clearCookie(res, "sid");

    return ApiResponse.Ok(res, "All user sessions deleted successfully", {});
  }
);

//? delete account
export const deleteAccount = AsyncHandler(
  async (req: AuthenticatedRequest, res) => {
    const data: DeleteAccountPayload = req.body;
    await userService.deleteAccount({
      requesterId: req.user!._id.toString(),
      targetUserId: data.userId,
      type: data.type,
    });

    return ApiResponse.Success(
      res,
      `Account ${data.type === "soft" ? "deactivated" : "deleted"} successfully`
    );
  }
);

//? logout user
export const logoutUser = AsyncHandler(
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const user = await userService.getUserById(req.user!._id.toString());

    if (!user) {
      throw ApiError.unauthorized("Unauthorized access");
    }

    await userService.deleteSessionsByUserId(user._id.toString());

    clearCookie(res, "sid");
    return ApiResponse.Success(res, "Logged out successfully!");
  }
);
