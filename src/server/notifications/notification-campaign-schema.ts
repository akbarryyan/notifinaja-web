import { z } from "zod";

const targetTypeSchema = z.enum(["all_devices", "user_identifier", "platform"]);

export const createNotificationCampaignSchema = z
  .object({
    projectId: z.string().trim().min(1, "Project ID is required."),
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
    imageUrl: z
      .string()
      .trim()
      .url("Image URL must be valid.")
      .or(z.literal(""))
      .optional(),
    deepLink: z
      .string()
      .trim()
      .url("Deep link must be a valid URL.")
      .or(z.literal(""))
      .optional(),
    targetType: targetTypeSchema,
    targetValue: z.string().trim().optional(),
    scheduledAt: z.string().trim().optional(),
  })
  .superRefine((data, ctx) => {
    if (
      (data.targetType === "user_identifier" || data.targetType === "platform") &&
      !data.targetValue
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Target value is required for this target type.",
        path: ["targetValue"],
      });
    }
  });

export const deleteNotificationCampaignSchema = z.object({
  notificationId: z.string().trim().min(1, "Notification ID is required."),
});

export type CreateNotificationCampaignInput = z.infer<
  typeof createNotificationCampaignSchema
>;
export type DeleteNotificationCampaignInput = z.infer<
  typeof deleteNotificationCampaignSchema
>;
