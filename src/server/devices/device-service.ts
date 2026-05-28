import { prisma } from "@/src/server/db";
import { registerDeviceSchema } from "@/src/server/devices/device-schema";

export async function registerDevice(input: unknown) {
  const data = registerDeviceSchema.parse(input);

  const project = await prisma.project.findUnique({
    where: {
      apiKey: data.apiKey,
    },
    select: {
      id: true,
      name: true,
      apiKey: true,
    },
  });

  if (!project) {
    throw new Error("PROJECT_API_KEY_INVALID");
  }

  const now = new Date();

  const device = await prisma.device.upsert({
    where: {
      fcmToken: data.fcmToken,
    },
    update: {
      projectId: project.id,
      platform: data.platform,
      userIdentifier: data.userIdentifier,
      appVersion: data.appVersion,
      deviceModel: data.deviceModel,
      lastActiveAt: now,
    },
    create: {
      projectId: project.id,
      fcmToken: data.fcmToken,
      platform: data.platform,
      userIdentifier: data.userIdentifier,
      appVersion: data.appVersion,
      deviceModel: data.deviceModel,
      lastActiveAt: now,
    },
    select: {
      id: true,
      projectId: true,
      fcmToken: true,
      platform: true,
      userIdentifier: true,
      appVersion: true,
      deviceModel: true,
      lastActiveAt: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  return {
    project,
    device,
  };
}
