import type { Request, Response, NextFunction } from "express";
import { env } from "#configs/env.js";
import { logger } from "#utils/logger.js";
import { ApiError } from "#utils/api-error.js";

export const errorHandler = (
  error: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): void => {
  const isApiError = error instanceof ApiError;

  const statusCode = isApiError ? error.statusCode : 500;
  const message = isApiError ? error.message : "Internal server error";
  const errors = isApiError ? error.errors : undefined;

  logger.error("Request error", {
    method: req.method,
    path: req.originalUrl,
    statusCode,
    message,
    errors,
    stack: error instanceof Error ? error.stack : undefined,
  });

  res.status(statusCode).json({
    success: false,
    message,
    statusCode,
    ...(errors !== undefined && { errors }),
    ...(env.NODE_ENV === "development" &&
      error instanceof Error && { stack: error.stack }),
  });
};
