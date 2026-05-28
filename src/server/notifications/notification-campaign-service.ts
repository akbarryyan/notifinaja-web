import type { Prisma } from "@/src/generated/prisma/client";
import {
  NotificationStatus,
  NotificationTargetType,
} from "@/src/generated/prisma/enums";
import { prisma } from "@/src/server/db";
import {
  createNotificationCampaignSchema,
  deleteNotificationCampaignSchema,
  type CreateNotificationCampaignInput,
  type DeleteNotificationCampaignInput,
} from "@/src/server/notifications/notification-campaign-schema";

const notificationCampaignSelect = {
  id: true,
  projectId: true,
  title: true,
  body: true,
  imageUrl: true,
  deepLink: true,
  targetType: true,
  targetValue: true,
  status: true,
  scheduledAt: true,
  sentAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.NotificationSelect;

export type NotificationCampaignItem = Prisma.NotificationGetPayload<{
  select: typeof notificationCampaignSelect;
}>;

function normalizeOptionalString(value?: string) {
  if (!value) {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function parseScheduledAt(value?: string) {
  const normalized = normalizeOptionalString(value);

  if (!normalized) {
    return null;
  }

  const date = new Date(normalized);

  if (Number.isNaN(date.getTime())) {
    throw new Error("INVALID_SCHEDULED_AT");
  }

  return date;
}

export async function createNotificationCampaign(
  input: CreateNotificationCampaignInput,
) {
  const data = createNotificationCampaignSchema.parse(input);

  const project = await prisma.project.findUnique({
    where: { id: data.projectId },
    select: { id: true },
  });

  if (!project) {
    throw new Error("PROJECT_NOT_FOUND");
  }

  const scheduledAt = parseScheduledAt(data.scheduledAt);
  const targetType = data.targetType as NotificationTargetType;

  return prisma.notification.create({
    data: {
      projectId: data.projectId,
      title: data.title,
      body: data.body,
      imageUrl: normalizeOptionalString(data.imageUrl),
      deepLink: normalizeOptionalString(data.deepLink),
      targetType,
      targetValue: normalizeOptionalString(data.targetValue),
      status: scheduledAt
        ? NotificationStatus.scheduled
        : NotificationStatus.draft,
      scheduledAt,
    },
    select: notificationCampaignSelect,
  });
}

export async function listNotificationCampaigns(projectId: string) {
  return prisma.notification.findMany({
    where: { projectId },
    select: notificationCampaignSelect,
    orderBy: {
      createdAt: "desc",
    },
  });
}

export async function deleteNotificationCampaign(
  input: DeleteNotificationCampaignInput,
) {
  const data = deleteNotificationCampaignSchema.parse(input);

  const notification = await prisma.notification.findUnique({
    where: { id: data.notificationId },
    select: notificationCampaignSelect,
  });

  if (!notification) {
    throw new Error("NOTIFICATION_NOT_FOUND");
  }

  await prisma.notification.delete({
    where: {
      id: data.notificationId,
    },
  });

  return notification;
}
