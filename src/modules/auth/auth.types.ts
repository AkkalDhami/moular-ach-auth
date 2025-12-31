import { Response } from "express";
export interface ResetPasswordPayload {
  email: string;
  newPassword: string;
  hashedResetPasswordToken?: string;
}

export interface ChangePasswordPayload {
  userId: string;
  oldPassword: string;
  newPassword: string;
  hashedChangePasswordToken?: string;
  sessionId?: string;
}

export interface ICookie {
  res: Response;
  cookie: string;
  token: string;
  maxAge: number;
}
