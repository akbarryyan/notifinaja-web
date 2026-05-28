import { NextResponse } from "next/server";

import { toApiError } from "@/src/server/http/api-errors";
import { registerDevice } from "@/src/server/devices/device-service";

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();
    const result = await registerDevice(body);

    return NextResponse.json(
      {
        message: "Device registered successfully.",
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
