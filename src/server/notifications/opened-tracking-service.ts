import { prisma } from "@/src/server/db";
import {
  trackNotificationOpenedSchema,
} from "@/src/server/notifications/opened-tracking-schema";

export async function trackNotificationOpened(input: unknown) {
  const data = trackNotificationOpenedSchema.parse(input);
  const openedAt =
    data.openedAt && data.openedAt.trim().length > 0
      ? new Date(data.openedAt)
      : new Date();

  const notificationLog = await prisma.notificationLog.findFirst({
    where: {
      notificationId: data.notificationId,
      fcmToken: data.fcmToken,
    },
    orderBy: [
      {
        sentAt: "desc",
      },
      {
        createdAt: "desc",
      },
    ],
    select: {
      id: true,
      notificationId: true,
      deviceId: true,
      fcmToken: true,
      openedAt: true,
      notification: {
        select: {
          id: true,
          title: true,
          projectId: true,
        },
      },
    },
  });

  if (!notificationLog) {
    throw new Error("NOTIFICATION_LOG_NOT_FOUND");
  }

  if (notificationLog.openedAt) {
    return {
      alreadyTracked: true,
      logId: notificationLog.id,
      notificationId: notificationLog.notificationId,
      deviceId: notificationLog.deviceId,
      openedAt: notificationLog.openedAt,
      notification: notificationLog.notification,
    };
  }

  const updatedLog = await prisma.notificationLog.update({
    where: {
      id: notificationLog.id,
    },
    data: {
      openedAt,
    },
    select: {
      id: true,
      notificationId: true,
      deviceId: true,
      openedAt: true,
      notification: {
        select: {
          id: true,
          title: true,
          projectId: true,
        },
      },
    },
  });

  return {
    alreadyTracked: false,
    logId: updatedLog.id,
    notificationId: updatedLog.notificationId,
    deviceId: updatedLog.deviceId,
    openedAt: updatedLog.openedAt,
    notification: updatedLog.notification,
  };
}
