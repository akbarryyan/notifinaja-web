import { z } from "zod";

export const sendTestNotificationSchema = z.object({
  projectId: z.string().trim().min(1, "Project ID is required."),
  deviceId: z.string().trim().min(1, "Device ID is required."),
  title: z
    .string()
    .trim()
    .min(2, "Title must be at least 2 characters.")
    .max(191, "Title is too long."),
  body: z
    .string()
    .trim()
    .min(2, "Body must be at least 2 characters.")
    .max(1000, "Body is too long."),
});

export type SendTestNotificationInput = z.infer<
  typeof sendTestNotificationSchema
>;
