import { NextResponse } from "next/server";

import { toApiError } from "@/src/server/http/api-errors";
import {
  createNotificationCampaign,
  listNotificationCampaigns,
} from "@/src/server/notifications/notification-campaign-service";

type RouteContext = {
  params: Promise<{
    projectId: string;
  }>;
};

export async function GET(_: Request, context: RouteContext) {
  try {
    const { projectId } = await context.params;
    const notifications = await listNotificationCampaigns(projectId);

    return NextResponse.json({ data: notifications });
  } catch (error) {
    const apiError = toApiError(error);

    return NextResponse.json(
      { error: apiError.message, details: apiError.details },
      { status: apiError.status },
    );
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const { projectId } = await context.params;
    const body = (await request.json()) as Record<string, unknown>;

    const notification = await createNotificationCampaign({
      projectId,
      title: typeof body.title === "string" ? body.title : "",
      body: typeof body.body === "string" ? body.body : "",
      imageUrl: typeof body.imageUrl === "string" ? body.imageUrl : undefined,
      deepLink: typeof body.deepLink === "string" ? body.deepLink : undefined,
      targetType:
        body.targetType === "all_devices" ||
        body.targetType === "user_identifier" ||
        body.targetType === "platform"
          ? body.targetType
          : "all_devices",
      targetValue:
        typeof body.targetValue === "string" ? body.targetValue : undefined,
      scheduledAt:
        typeof body.scheduledAt === "string" ? body.scheduledAt : undefined,
    });

    return NextResponse.json({ data: notification }, { status: 201 });
  } catch (error) {
    const apiError = toApiError(error);

    return NextResponse.json(
      { error: apiError.message, details: apiError.details },
      { status: apiError.status },
    );
  }
}
