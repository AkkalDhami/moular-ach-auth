import z, { ZodError, type ZodObject } from "zod";
import { Request, Response, NextFunction } from "express";
import { ApiError } from "#utils/api-error.js";

export const validateRequest =
  (schema: ZodObject<any>) =>
  (req: Request, res: Response, next: NextFunction) => {
    try {
      schema.parse(req.body);

      next();
    } catch (error) {
      if (!(error instanceof ZodError)) {
        return next(error);
      }

      throw ApiError.validation(
        "Invalid request data",
        z.flattenError(error).fieldErrors || z.flattenError(error)
      );
    }
  };
