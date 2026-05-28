import { z } from "zod";

export const trackNotificationOpenedSchema = z.object({
  notificationId: z.string().min(1, "notificationId is required."),
  fcmToken: z.string().min(1, "fcmToken is required."),
  openedAt: z
    .string()
    .datetime({ offset: true })
    .optional()
    .or(z.literal("")),
});

export type TrackNotificationOpenedInput = z.infer<
  typeof trackNotificationOpenedSchema
>;
