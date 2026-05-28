import { NextResponse } from "next/server";

import { toApiError } from "@/src/server/http/api-errors";
import { trackNotificationOpened } from "@/src/server/notifications/opened-tracking-service";

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();
    const result = await trackNotificationOpened(body);

    return NextResponse.json(
      {
        message: "Notification open tracked successfully.",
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
