import { Router } from "express";
import {
  deleteAccount,
  deleteAllUserSessions,
  deleteUserSession,
  getUserProfile,
  getUserSession,
  getUserSessions,
  logoutUser,
  updateUserProfile,
} from "./user.controller";
import { isAuthenticated } from "#middlewares/verify-authentication.js";
import { checkEmailRestriction } from "#middlewares/check-email-restriction.js";
import { validateObjectId } from "#middlewares/validate-objectId.js";
import { deleteAccountLimiter } from "#lib/rate-limiter.js";
import { validateRequest } from "#middlewares/validate-request.js";
import { DeleteAccountSchema, UpdateProfileSchema } from "./user.validation";
import upload from "#middlewares/upload-file.js";

const router = Router();

router.get("/profile", isAuthenticated, checkEmailRestriction, getUserProfile);

router.patch(
  "/profile",
  upload.single("avatar"),
  isAuthenticated,
  checkEmailRestriction,
  validateRequest(UpdateProfileSchema),
  updateUserProfile
);

router.get(
  "/sessions",
  isAuthenticated,
  checkEmailRestriction,
  getUserSessions
);

router.get(
  "/sessions/:sessionId",
  isAuthenticated,
  validateObjectId("sessionId"),
  checkEmailRestriction,
  getUserSession
);

router.delete(
  "/sessions/:sessionId",
  isAuthenticated,
  validateObjectId("sessionId"),
  deleteUserSession
);

router.delete("/sessions", isAuthenticated, deleteAllUserSessions);

router.delete(
  "/delete-account",
  isAuthenticated,
  validateObjectId("targetUserId"),
  validateRequest(DeleteAccountSchema),
  checkEmailRestriction,
  deleteAccountLimiter,
  deleteAccount
);

router.post("/logout", isAuthenticated, checkEmailRestriction, logoutUser);

export default router;
