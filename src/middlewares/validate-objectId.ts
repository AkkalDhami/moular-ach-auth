import { Types } from "mongoose";
import type { Request, Response, NextFunction } from "express";
import { ApiError } from "#utils/api-error.js";

export const validateObjectId =
  (paramName: string = "id") =>
  (req: Request, _res: Response, next: NextFunction): void => {
    const value =
      req.params[paramName] || req.body[paramName] || req.query[paramName];

    if (!value) {
      throw ApiError.badRequest(`${paramName} is required`);
    }

    if (!Types.ObjectId.isValid(value)) {
      throw ApiError.badRequest(`Invalid ${paramName}`);
    }

    next();
  };
