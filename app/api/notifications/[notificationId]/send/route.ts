import { NextResponse } from "next/server";

import { toApiError } from "@/src/server/http/api-errors";
import { sendNotificationCampaignNow } from "@/src/server/notifications/send-now-service";

type RouteContext = {
  params: Promise<{
    notificationId: string;
  }>;
};

export async function POST(_: Request, context: RouteContext) {
  try {
    const { notificationId } = await context.params;
    const result = await sendNotificationCampaignNow(notificationId);

    return NextResponse.json(
      {
        message: "Notification campaign sent.",
        data: result,
      },
      { status: 200 },
    );
  } catch (error) {
    const apiError = toApiError(error);

    return NextResponse.json(
      { error: apiError.message, details: apiError.details },
      { status: apiError.status },
    );
  }
}
