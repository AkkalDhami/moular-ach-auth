import { REACTIVATION_AVAILABLE_AT } from "#constants/auth-constants.js";
import cloudinary from "#lib/cloudinary.js";
import { ApiError } from "#utils/api-error.js";
import Session from "../auth/session.model";
import User from "./user.model";
import { IDeleteAccountPayload, IUpdateProfile } from "./user.types";

export class UserService {
  async getUserById(userId: string) {
    return await User.findById(userId);
  }

  async updateUserProfile(payload: IUpdateProfile): Promise<void> {
    const { userId, name, file } = payload;

    const user = await User.findById(userId);
    if (!user) {
      throw ApiError.notFound("User not found");
    }

    if (file && user.avatar?.public_id) {
      await cloudinary.uploader.destroy(user.avatar.public_id);
    }

    if (file) {
      user.avatar = {
        public_id: file.filename,
        url: file.path,
        size: file.size,
      };
    }

    if (name) {
      user.name = name;
    }

    await user.save();
  }

  async getUserSessions(userId: string) {
    return await Session.find({ userId });
  }

  async getSessionById(_id: string) {
    return await Session.find({ _id });
  }

  async deleteSessionById(_id: string) {
    return await Session.deleteOne({ _id });
  }

  async deleteSessionsByUserId(userId: string) {
    return await Session.deleteMany({ userId });
  }

  async deleteAccount(payload: IDeleteAccountPayload): Promise<void> {
    const { requesterId, targetUserId, type } = payload;

    if (requesterId !== targetUserId) {
      throw ApiError.forbidden("You are not authorized to delete this account");
    }

    const user = await User.findById(targetUserId);
    if (!user) {
      throw ApiError.notFound("User not found");
    }

    if (type === "soft") {
      user.isDeleted = true;
      user.deletedAt = new Date();
      user.reActivateAvailableAt = new Date(
        Date.now() + REACTIVATION_AVAILABLE_AT
      );
      await user.save();
      return;
    }

    if (type === "hard") {
      if (user.avatar?.public_id) {
        await cloudinary.uploader.destroy(user.avatar.public_id);
      }

      await User.findByIdAndDelete(targetUserId);
      return;
    }

    throw ApiError.badRequest("Invalid delete type");
  }

  async reactivateAccount(userId: string): Promise<void> {
    const user = await User.findById(userId);
    if (!user) {
      throw ApiError.notFound("User not found");
    }

    if (!user.isDeleted || !user.deletedAt) {
      throw ApiError.badRequest("Your account is already active");
    }

    if (
      user.reActivateAvailableAt &&
      new Date(user.reActivateAvailableAt) > new Date()
    ) {
      const daysLeft = Math.ceil(
        (user.reActivateAvailableAt.getTime() - Date.now()) /
          (1000 * 60 * 60 * 24)
      );

      throw ApiError.badRequest(
        `You can reactivate your account after ${daysLeft} days`
      );
    }

    user.isDeleted = false;
    await user.save();

    await User.updateOne(
      { _id: userId },
      { $unset: { deletedAt: "", reActivateAvailableAt: "" } }
    );
  }
}
