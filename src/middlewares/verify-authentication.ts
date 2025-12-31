import { NextFunction, Request, Response } from "express";

import { logger } from "#utils/logger.js";
import { SESSION_EXPIRY } from "#constants/auth-constants.js";
import { UserRequest } from "../modules/user/user.types";
import { ApiResponse } from "#utils/api-response.js";
import { ApiError } from "#utils/api-error.js";
import { generateHashedToken } from "../modules/auth/auth.helper";
import Session from "../modules/auth/session.model";
import { UserService } from "../modules/user/user.service";

export async function isAuthenticated(
  req: UserRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const sid = req.cookies?.sid;

    const authorization = req.headers.authorization;
    const token = authorization?.split(" ")[1];

    console.log({ sid });

    if (!sid && !token) {
      throw ApiError.unauthorized("Unauthorized access");
    }

    const hashedSession = generateHashedToken(sid ?? token);

    const session = await Session.findOne({
      tokenHash: hashedSession,
      isActive: true,
      expiresAt: { $gt: new Date() },
    });

    if (!session) {
      throw ApiError.unauthorized("Session not found or expired");
    }

    if (
      session.userAgent !== req.headers["user-agent"] ||
      session.ip !== req.ip
    ) {
      throw ApiError.unauthorized("Unauthorized access from different device");
    }

    const user = await new UserService().getUserById(session.userId.toString());
    if (!user) {
      throw ApiError.unauthorized("User not found for this session");
    }

    req.user = {
      _id: user._id,
      role: user.role,
    };
    req.session = {
      _id: session._id.toString(),
      token: sid || token,
    };

    const remainingTime = session.expiresAt.getTime() - Date.now();
    const EXTEND_THRESHOLD = SESSION_EXPIRY * 0.25;

    if (remainingTime < EXTEND_THRESHOLD) {
      await Session.updateOne(
        { _id: session._id.toString() },
        {
          $set: {
            lastUsedAt: new Date(),
            expiresAt: new Date(Date.now() + SESSION_EXPIRY),
          },
        }
      );
    }

    return next();
  } catch (err: any) {
    logger.error(err?.message);
    throw ApiError.unauthorized("Unauthorized, Please login first.");
  }
}

export const authorizeRoles =
  (...allowedRoles: ("admin" | "user")[]) =>
  (req: UserRequest, res: Response, next: NextFunction) => {
    if (!req.user || !req.session) {
      throw ApiError.unauthorized("Unauthorized, Please login first.");
    }

    if (!allowedRoles.includes(req.user.role)) {
      throw ApiError.forbidden(
        "Forbidden, limited access. You do not have permission to access this resource"
      );
    }
    next();
  };
