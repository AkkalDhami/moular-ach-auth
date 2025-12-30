import { STATUS_CODES, StatusCode } from "#constants/status-codes.js";
import type { Response } from "express";

type ApiResponseParams<T> = {
  success: boolean;
  message: string;
  statusCode: StatusCode;
  data?: T | null;
  errors?: unknown;
};

export class ApiResponse<T = unknown> {
  public readonly success: boolean;
  public readonly message: string;
  public readonly statusCode: StatusCode;
  public readonly data?: T | null;
  public readonly errors?: unknown;

  constructor({
    success,
    message,
    statusCode,
    data = null,
    errors,
  }: ApiResponseParams<T>) {
    this.success = success;
    this.message = message;
    this.statusCode = statusCode;
    this.data = data;
    this.errors = errors;
  }

  send(res: Response): Response {
    return res.status(this.statusCode).json({
      success: this.success,
      message: this.message,
      statusCode: this.statusCode,
      ...(this.data !== undefined && { data: this.data }),
      ...(this.errors !== undefined && { errors: this.errors }),
    });
  }

  static Success<T>(
    res: Response,
    message: string,
    data?: T,
    statusCode: StatusCode = STATUS_CODES.OK
  ): Response {
    return new ApiResponse<T>({
      success: true,
      message,
      data,
      statusCode,
    }).send(res);
  }

  // static Error(
  //   res: Response,
  //   message: string,
  //   statusCode: StatusCode,
  //   errors?: unknown
  // ): Response {
  //   return new ApiResponse({
  //     success: false,
  //     message,
  //     statusCode: statusCode || STATUS_CODES.INTERNAL_SERVER_ERROR,
  //     errors,
  //   }).send(res);
  // }

  static Ok<T>(res: Response, message = "OK", data?: T) {
    return ApiResponse.Success(res, message, data, STATUS_CODES.OK);
  }

  static Created<T>(res: Response, message = "Created", data?: T) {
    return ApiResponse.Success(res, message, data, STATUS_CODES.CREATED);
  }

  // static BadRequest(res: Response, message = "Bad Request", errors?: unknown) {
  //   return ApiResponse.Error(res, message, STATUS_CODES.BAD_REQUEST, errors);
  // }

  // static Unauthorized(res: Response, message = "Unauthorized") {
  //   return ApiResponse.Error(res, message, STATUS_CODES.UNAUTHORIZED);
  // }

  // static Forbidden(res: Response, message = "Forbidden") {
  //   return ApiResponse.Error(res, message, STATUS_CODES.FORBIDDEN);
  // }

  // static NotFound(res: Response, message = "Not Found") {
  //   return ApiResponse.Error(res, message, STATUS_CODES.NOT_FOUND);
  // }

  // static Conflict(res: Response, message = "Conflict") {
  //   return ApiResponse.Error(res, message, STATUS_CODES.CONFLICT);
  // }

  // static ValidationError(
  //   res: Response,
  //   message = "Validation failed",
  //   errors?: unknown
  // ) {
  //   return ApiResponse.Error(
  //     res,
  //     message,
  //     STATUS_CODES.UNPROCESSABLE_ENTITY,
  //     errors
  //   );
  // }

  // static ServerError(
  //   res: Response,
  //   message = "Internal Server Error",
  //   errors?: unknown
  // ) {
  //   return ApiResponse.Error(
  //     res,
  //     message,
  //     STATUS_CODES.INTERNAL_SERVER_ERROR,
  //     errors
  //   );
  // }
}
