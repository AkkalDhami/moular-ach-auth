import z from "zod";
import { nameSchema } from "../auth/auth.validation";

export const DeleteAccountSchema = z.object({
  userId: z.string({ error: "User id must be a string" }).min(1, {
    message: "User id is required",
  }),
  type: z
    .enum(["soft", "hard"], { error: "Type must be either soft or hard" })
    .default("soft"),
});

export const UpdateProfileSchema = z.object({
  name: nameSchema,
  avatar: z.string().optional(),
});

export type DeleteAccountPayload = z.infer<typeof DeleteAccountSchema>;
export type UpdateProfilePayload = z.infer<typeof UpdateProfileSchema>;
