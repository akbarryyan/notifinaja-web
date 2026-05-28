import { NextResponse } from "next/server";

import { ApiError, toApiError } from "@/src/server/http/api-errors";
import { processDueScheduledNotifications } from "@/src/server/notifications/scheduled-notification-service";

const INTERNAL_CRON_SECRET = process.env.INTERNAL_CRON_SECRET;

function authorize(request: Request) {
  if (!INTERNAL_CRON_SECRET) {
    throw new ApiError(
      "INTERNAL_CRON_SECRET is not configured on the server.",
      500,
    );
  }

  const authHeader = request.headers.get("authorization");
  const expectedValue = `Bearer ${INTERNAL_CRON_SECRET}`;

  if (authHeader !== expectedValue) {
    throw new ApiError("Unauthorized scheduled notification trigger.", 401);
  }
}

export async function POST(request: Request) {
  try {
    authorize(request);
    const result = await processDueScheduledNotifications();

    return NextResponse.json(
      {
        message: "Scheduled notifications processed.",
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
