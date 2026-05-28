import { NotificationStatus } from "@/src/generated/prisma/enums";
import { prisma } from "@/src/server/db";
import { isInvalidFcmTokenError } from "@/src/server/devices/device-cleanup";
import { getProjectMessaging } from "@/src/server/firebase/firebase-admin";
import { ApiError } from "@/src/server/http/api-errors";
import {
  sendTestNotificationSchema,
  type SendTestNotificationInput,
} from "@/src/server/notifications/test-notification-schema";

export async function sendTestNotification(input: SendTestNotificationInput) {
  const data = sendTestNotificationSchema.parse(input);

  const project = await prisma.project.findUnique({
    where: {
      id: data.projectId,
    },
    select: {
      id: true,
      name: true,
      firebaseCredentials: true,
    },
  });

  if (!project) {
    throw new Error("PROJECT_NOT_FOUND");
  }

  const device = await prisma.device.findFirst({
    where: {
      id: data.deviceId,
      projectId: data.projectId,
    },
    select: {
      id: true,
      projectId: true,
      fcmToken: true,
      platform: true,
      userIdentifier: true,
    },
  });

  if (!device) {
    throw new ApiError("Device not found for this project.", 404);
  }

  const notification = await prisma.notification.create({
    data: {
      projectId: project.id,
      title: data.title,
      body: data.body,
      targetType: "all_devices",
      targetValue: device.id,
      status: NotificationStatus.sent,
      sentAt: new Date(),
    },
    select: {
      id: true,
      title: true,
      body: true,
      sentAt: true,
    },
  });

  const messaging = getProjectMessaging(project.firebaseCredentials);
  let messageId: string;

  try {
    messageId = await messaging.send({
      token: device.fcmToken,
      notification: {
        title: data.title,
        body: data.body,
      },
      data: {
        notificationId: notification.id,
        projectId: project.id,
        deviceId: device.id,
        type: "test_notification",
      },
      android: {
        priority: "high",
        notification: {
          channelId: "default",
        },
      },
    });
  } catch (error) {
    await prisma.notification.update({
      where: {
        id: notification.id,
      },
      data: {
        status: NotificationStatus.failed,
        sentAt: null,
      },
    });

    if (isInvalidFcmTokenError(error)) {
      await prisma.device.delete({
        where: {
          id: device.id,
        },
      });
    }

    throw error;
  }

  const log = await prisma.notificationLog.create({
    data: {
      notificationId: notification.id,
      deviceId: device.id,
      fcmToken: device.fcmToken,
      status: "success",
      sentAt: new Date(),
    },
    select: {
      id: true,
      status: true,
      sentAt: true,
    },
  });

  return {
    messageId,
    project: {
      id: project.id,
      name: project.name,
    },
    device,
    notification,
    log,
  };
}
