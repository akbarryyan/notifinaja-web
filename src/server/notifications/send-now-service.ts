import { NotificationLogStatus, NotificationStatus } from "@/src/generated/prisma/enums";
import { prisma } from "@/src/server/db";
import { isInvalidFcmTokenError } from "@/src/server/devices/device-cleanup";
import { getProjectMessaging } from "@/src/server/firebase/firebase-admin";
import { ApiError } from "@/src/server/http/api-errors";

const FCM_BATCH_LIMIT = 500;

type TargetDevice = {
  id: string;
  fcmToken: string;
  platform: "android" | "ios";
  userIdentifier: string | null;
};

function chunkArray<T>(items: T[], size: number) {
  const chunks: T[][] = [];

  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }

  return chunks;
}

async function resolveTargetDevices(
  projectId: string,
  targetType: string,
  targetValue: string | null,
) {
  if (targetType === "all_devices") {
    return prisma.device.findMany({
      where: { projectId },
      select: {
        id: true,
        fcmToken: true,
        platform: true,
        userIdentifier: true,
      },
    });
  }

  if (targetType === "user_identifier") {
    return prisma.device.findMany({
      where: {
        projectId,
        userIdentifier: targetValue,
      },
      select: {
        id: true,
        fcmToken: true,
        platform: true,
        userIdentifier: true,
      },
    });
  }

  if (targetType === "platform") {
    return prisma.device.findMany({
      where: {
        projectId,
        platform: targetValue === "ios" ? "ios" : "android",
      },
      select: {
        id: true,
        fcmToken: true,
        platform: true,
        userIdentifier: true,
      },
    });
  }

  throw new ApiError("Unsupported notification target type.", 400);
}

export async function sendNotificationCampaignNow(notificationId: string) {
  const notification = await prisma.notification.findUnique({
    where: { id: notificationId },
    select: {
      id: true,
      projectId: true,
      title: true,
      body: true,
      imageUrl: true,
      deepLink: true,
      targetType: true,
      targetValue: true,
      status: true,
      project: {
        select: {
          id: true,
          name: true,
          firebaseCredentials: true,
        },
      },
    },
  });

  if (!notification) {
    throw new Error("NOTIFICATION_NOT_FOUND");
  }

  if (notification.status === NotificationStatus.sent) {
    throw new ApiError("Notification campaign has already been sent.", 400);
  }

  await prisma.notification.update({
    where: { id: notification.id },
    data: {
      status: NotificationStatus.sending,
    },
  });

  const devices = (await resolveTargetDevices(
    notification.projectId,
    notification.targetType,
    notification.targetValue,
  )) as TargetDevice[];

  if (devices.length === 0) {
    await prisma.notification.update({
      where: { id: notification.id },
      data: {
        status: NotificationStatus.failed,
      },
    });

    throw new ApiError("No devices found for this campaign target.", 400);
  }

  const messaging = getProjectMessaging(notification.project.firebaseCredentials);
  const batches = chunkArray(devices, FCM_BATCH_LIMIT);

  let successCount = 0;
  let failedCount = 0;
  const failedTokens: string[] = [];
  const invalidDeviceIds = new Set<string>();

  for (const batch of batches) {
    const response = await messaging.sendEachForMulticast({
      tokens: batch.map((device) => device.fcmToken),
      notification: {
        title: notification.title,
        body: notification.body,
      },
      data: {
        notificationId: notification.id,
        projectId: notification.projectId,
        type: "campaign_notification",
        ...(notification.deepLink ? { deepLink: notification.deepLink } : {}),
      },
      android: {
        priority: "high",
        notification: {
          ...(notification.imageUrl ? { imageUrl: notification.imageUrl } : {}),
          channelId: "default",
        },
      },
    });

    const now = new Date();

    await prisma.notificationLog.createMany({
      data: batch.map((device, index) => {
        const result = response.responses[index];
        const isSuccess = result?.success ?? false;

        if (isSuccess) {
          successCount += 1;
        } else {
          failedCount += 1;
          failedTokens.push(device.fcmToken);

          if (isInvalidFcmTokenError(result?.error)) {
            invalidDeviceIds.add(device.id);
          }
        }

        return {
          notificationId: notification.id,
          deviceId: device.id,
          fcmToken: device.fcmToken,
          status: isSuccess
            ? NotificationLogStatus.success
            : NotificationLogStatus.failed,
          errorMessage: isSuccess ? null : (result?.error?.message ?? "Unknown FCM error"),
          sentAt: now,
        };
      }),
    });
  }

  if (invalidDeviceIds.size > 0) {
    await prisma.device.deleteMany({
      where: {
        id: {
          in: Array.from(invalidDeviceIds),
        },
      },
    });
  }

  const finalStatus =
    successCount > 0 ? NotificationStatus.sent : NotificationStatus.failed;
  const sentAt = successCount > 0 ? new Date() : null;

  await prisma.notification.update({
    where: { id: notification.id },
    data: {
      status: finalStatus,
      sentAt,
    },
  });

  return {
    notificationId: notification.id,
    project: {
      id: notification.project.id,
      name: notification.project.name,
    },
    targetType: notification.targetType,
    targetValue: notification.targetValue,
    totalDevices: devices.length,
    successCount,
    failedCount,
    cleanedUpInvalidDeviceCount: invalidDeviceIds.size,
    failedTokens,
    status: finalStatus,
    sentAt,
  };
}
