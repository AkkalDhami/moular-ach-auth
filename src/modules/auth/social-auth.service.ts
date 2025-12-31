import { OAuth2Client } from "google-auth-library";
import { ApiError } from "#utils/api-error.js";
import { env } from "#configs/env.js";
import User from "../user/user.model";

export class SocialAuthService {
  private googleClient: OAuth2Client;

  constructor() {
    this.googleClient = new OAuth2Client(
      env.GOOGLE_CLIENT_ID,
      env.GOOGLE_CLIENT_SECRET,
      env.GOOGLE_REDIRECT_URI
    );
  }

  async googleCallback(code: string) {
    if (!code) {
      throw ApiError.badRequest("Missing google code in the callback");
    }

    const { tokens } = await this.googleClient.getToken(code);

    if (!tokens.id_token) {
      throw ApiError.badRequest("Google IdToken is required");
    }
    const ticket = await this.googleClient.verifyIdToken({
      idToken: tokens.id_token,
      audience: env.GOOGLE_CLIENT_ID,
    });

    const payload = ticket.getPayload();

    if (!payload?.email || !payload.email_verified) {
      throw ApiError.badRequest("Please verify your Google email");
    }

    const email = payload.email;

    let user = await User.findOne({ email });

    if (user) {
      if (!user.isEmailVerified) {
        user.isEmailVerified = true;
        await user.save();
      }

      return {
        isNewUser: false,
        user,
      };
    }

    user = await User.create({
      name: payload.name,
      email,
      isEmailVerified: true,
      provider: "google",
      providerId: payload.sub,
      avatar: payload.picture ? { url: payload.picture } : undefined,
    });

    return {
      isNewUser: true,
      user,
    };
  }
}
