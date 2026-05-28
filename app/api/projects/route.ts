import { NextResponse } from "next/server";

import { toApiError } from "@/src/server/http/api-errors";
import {
  createProject,
  listProjects,
  parseAnalyticsWindow,
} from "@/src/server/projects/project-service";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const window = parseAnalyticsWindow(searchParams.get("window"));
    const projects = await listProjects({ window });

    return NextResponse.json({ data: projects });
  } catch (error) {
    const apiError = toApiError(error);

    return NextResponse.json(
      { error: apiError.message, details: apiError.details },
      { status: apiError.status },
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const project = await createProject({
      name: typeof body.name === "string" ? body.name : "",
      firebaseCredentials: body.firebaseCredentials,
    });

    return NextResponse.json({ data: project }, { status: 201 });
  } catch (error) {
    const apiError = toApiError(error);

    return NextResponse.json(
      { error: apiError.message, details: apiError.details },
      { status: apiError.status },
    );
  }
}
