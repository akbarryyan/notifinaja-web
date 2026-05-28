import { NextResponse } from "next/server";

import { toApiError } from "@/src/server/http/api-errors";
import {
  deleteProject,
  getProjectById,
  parseAnalyticsWindow,
  updateProject,
} from "@/src/server/projects/project-service";

type RouteContext = {
  params: Promise<{
    projectId: string;
  }>;
};

export async function GET(request: Request, context: RouteContext) {
  try {
    const { projectId } = await context.params;
    const { searchParams } = new URL(request.url);
    const window = parseAnalyticsWindow(searchParams.get("window"));
    const project = await getProjectById(projectId, { window });

    if (!project) {
      return NextResponse.json({ error: "Project not found." }, { status: 404 });
    }

    return NextResponse.json({ data: project });
  } catch (error) {
    const apiError = toApiError(error);

    return NextResponse.json(
      { error: apiError.message, details: apiError.details },
      { status: apiError.status },
    );
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { projectId } = await context.params;
    const body = (await request.json()) as Record<string, unknown>;
    const project = await updateProject(projectId, {
      name: typeof body.name === "string" ? body.name : undefined,
      firebaseCredentials: body.firebaseCredentials,
    });

    return NextResponse.json({ data: project });
  } catch (error) {
    const apiError = toApiError(error);

    return NextResponse.json(
      { error: apiError.message, details: apiError.details },
      { status: apiError.status },
    );
  }
}

export async function DELETE(_: Request, context: RouteContext) {
  try {
    const { projectId } = await context.params;
    const project = await deleteProject(projectId);

    return NextResponse.json({ data: project });
  } catch (error) {
    const apiError = toApiError(error);

    return NextResponse.json(
      { error: apiError.message, details: apiError.details },
      { status: apiError.status },
    );
  }
}
