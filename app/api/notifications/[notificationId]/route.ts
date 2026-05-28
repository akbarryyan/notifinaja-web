import { NextResponse } from "next/server";

import { toApiError } from "@/src/server/http/api-errors";
import { deleteNotificationCampaign } from "@/src/server/notifications/notification-campaign-service";

type RouteContext = {
  params: Promise<{
    notificationId: string;
  }>;
};

export async function DELETE(_: Request, context: RouteContext) {
  try {
    const { notificationId } = await context.params;
    const notification = await deleteNotificationCampaign({ notificationId });

    return NextResponse.json({ data: notification });
  } catch (error) {
    const apiError = toApiError(error);

    return NextResponse.json(
      { error: apiError.message, details: apiError.details },
      { status: apiError.status },
    );
  }
}
