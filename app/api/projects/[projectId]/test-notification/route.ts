import { NextResponse } from "next/server";

import { toApiError } from "@/src/server/http/api-errors";
import { sendTestNotification } from "@/src/server/notifications/test-notification-service";

type RouteContext = {
  params: Promise<{
    projectId: string;
  }>;
};

export async function POST(request: Request, context: RouteContext) {
  try {
    const { projectId } = await context.params;
    const body = (await request.json()) as Record<string, unknown>;

    const result = await sendTestNotification({
      projectId,
      deviceId: typeof body.deviceId === "string" ? body.deviceId : "",
      title:
        typeof body.title === "string" ? body.title : "Notifinaja Test Push",
      body:
        typeof body.body === "string"
          ? body.body
          : "Test notification from Notifinaja backend.",
    });

    return NextResponse.json(
      {
        message: "Test notification sent successfully.",
        data: result,
      },
      { status: 201 },
    );
  } catch (error) {
    const apiError = toApiError(error);

    return NextResponse.json(
      { error: apiError.message, details: apiError.details },
      { status: apiError.status },
    );
  }
}
