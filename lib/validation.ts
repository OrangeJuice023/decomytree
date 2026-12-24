import { z } from "zod";

const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, "must be a #rrggbb color");

/** 48x48 client-downsampled sticker. Server enforces the decoded byte budget strictly. */
const stickerData = z
  .string()
  .regex(/^data:image\/(webp|png);base64,[A-Za-z0-9+/=]+$/, "invalid sticker data URL")
  .refine((s) => {
    const b64 = s.split(",")[1] ?? "";
    return Math.ceil((b64.length * 3) / 4) <= 25 * 1024;
  }, "sticker too large (max 25KB decoded)")
  .optional();

export const decorationInput = z.object({
  senderName: z.string().trim().min(1, "name is required").max(32, "name is too long"),
  message: z.string().trim().min(1, "message is required").max(500, "message is too long"),
  type: z.enum(["ORNAMENT", "GIFT"]),
  primaryColor: hexColor,
  secondaryColor: hexColor,
  pattern: z.enum(["SOLID", "STRIPED", "POLKA", "STAR"]),
  stickerData,
  hideName: z.boolean().optional().default(false),
  /** Honeypot: real users leave it empty. Checked before this schema runs. */
  website: z.string().max(0).optional(),
  turnstileToken: z.string().max(2048).optional(),
});

export type DecorationInput = z.infer<typeof decorationInput>;

export const ownerUnlockInput = z.object({
  pin: z.string().min(1).max(128),
});
