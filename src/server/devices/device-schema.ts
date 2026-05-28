import { z } from "zod";

const platformSchema = z.enum(["android", "ios"]);

export const registerDeviceSchema = z.object({
  apiKey: z
    .string()
    .trim()
    .min(1, "API key is required.")
    .startsWith("pc_", "API key format is invalid."),
  fcmToken: z.string().trim().min(20, "FCM token is required."),
  platform: platformSchema,
  userIdentifier: z.string().trim().min(1).max(191).optional(),
  appVersion: z.string().trim().min(1).max(50).optional(),
  deviceModel: z.string().trim().min(1).max(191).optional(),
});

export type RegisterDeviceInput = z.infer<typeof registerDeviceSchema>;
