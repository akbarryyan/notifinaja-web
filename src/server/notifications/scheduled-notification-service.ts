import { NotificationStatus } from "@/src/generated/prisma/enums";
import { prisma } from "@/src/server/db";
import { sendNotificationCampaignNow } from "@/src/server/notifications/send-now-service";

export async function listDueScheduledNotifications(limit = 20) {
  return prisma.notification.findMany({
    where: {
      status: NotificationStatus.scheduled,
      scheduledAt: {
        lte: new Date(),
      },
    },
    select: {
      id: true,
      projectId: true,
      title: true,
      scheduledAt: true,
      status: true,
    },
    orderBy: {
      scheduledAt: "asc",
    },
    take: limit,
  });
}

export async function processDueScheduledNotifications(limit = 20) {
  const notifications = await listDueScheduledNotifications(limit);
  const results: Array<{
    notificationId: string;
    status: "sent" | "failed";
    message?: string;
  }> = [];

  for (const notification of notifications) {
    try {
      await sendNotificationCampaignNow(notification.id);
      results.push({
        notificationId: notification.id,
        status: "sent",
      });
    } catch (error) {
      results.push({
        notificationId: notification.id,
        status: "failed",
        message: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }

  return {
    processedCount: notifications.length,
    results,
  };
}
