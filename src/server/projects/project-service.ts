import { randomBytes } from "node:crypto";

import { Prisma } from "@/src/generated/prisma/client";
import { prisma } from "@/src/server/db";
import {
  createProjectSchema,
  type CreateProjectInput,
  type UpdateProjectInput,
  updateProjectSchema,
} from "@/src/server/projects/project-schema";

const DEFAULT_OWNER_EMAIL =
  process.env.DEFAULT_OWNER_EMAIL ?? "owner@notifinaja.local";
const DEFAULT_OWNER_NAME =
  process.env.DEFAULT_OWNER_NAME ?? "Notifinaja Owner";

const projectSelect = {
  id: true,
  name: true,
  apiKey: true,
  firebaseCredentials: true,
  devices: {
    orderBy: {
      updatedAt: "desc",
    },
    take: 5,
    select: {
      id: true,
      fcmToken: true,
      platform: true,
      userIdentifier: true,
      appVersion: true,
      deviceModel: true,
      lastActiveAt: true,
      createdAt: true,
      updatedAt: true,
    },
  },
  notifications: {
    orderBy: {
      createdAt: "desc",
    },
    take: 5,
    select: {
      id: true,
      title: true,
      body: true,
      targetType: true,
      targetValue: true,
      status: true,
      scheduledAt: true,
      sentAt: true,
      createdAt: true,
      updatedAt: true,
      logs: {
        orderBy: {
          createdAt: "desc",
        },
        take: 50,
        select: {
          id: true,
          openedAt: true,
          sentAt: true,
          createdAt: true,
          status: true,
        },
      },
    },
  },
  createdAt: true,
  updatedAt: true,
  user: {
    select: {
      id: true,
      email: true,
      name: true,
    },
  },
} satisfies Prisma.ProjectSelect;

type ProjectRecord = Prisma.ProjectGetPayload<{
  select: typeof projectSelect;
}>;

export type ProjectAnalyticsSummary = {
  sentCount: number;
  failedCount: number;
  openedCount: number;
  openRate: number;
};

export type AnalyticsWindow = "7d" | "30d" | "all";

export const analyticsWindowOptions: Array<{
  value: AnalyticsWindow;
  label: string;
  days: number | null;
}> = [
  { value: "7d", label: "7 hari terakhir", days: 7 },
  { value: "30d", label: "30 hari terakhir", days: 30 },
  { value: "all", label: "All time", days: null },
];

export type ProjectListItem = ProjectRecord & {
  analytics: ProjectAnalyticsSummary;
};

type ProjectAnalyticsRow = {
  projectId: string;
  sentCount: bigint | number | null;
  failedCount: bigint | number | null;
  openedCount: bigint | number | null;
};

type ProjectQueryOptions = {
  window?: AnalyticsWindow;
};

function toSafeNumber(value: bigint | number | null | undefined) {
  if (typeof value === "bigint") {
    return Number(value);
  }

  return value ?? 0;
}

export function parseAnalyticsWindow(
  value: string | null | undefined,
): AnalyticsWindow {
  if (value === "7d" || value === "30d" || value === "all") {
    return value;
  }

  return "all";
}

function resolveAnalyticsWindowStart(window: AnalyticsWindow) {
  const option = analyticsWindowOptions.find((item) => item.value === window);

  if (!option || option.days === null) {
    return null;
  }

  return new Date(Date.now() - option.days * 24 * 60 * 60 * 1000);
}

async function attachProjectAnalytics(
  projects: ProjectRecord[],
  window: AnalyticsWindow,
): Promise<ProjectListItem[]> {
  if (projects.length === 0) {
    return [];
  }

  const projectIds = projects.map((project) => project.id);
  const windowStart = resolveAnalyticsWindowStart(window);
  const sentWindowCondition = windowStart
    ? Prisma.sql` AND nl.sent_at >= ${windowStart}`
    : Prisma.empty;
  const failedWindowCondition = windowStart
    ? Prisma.sql` AND nl.sent_at >= ${windowStart}`
    : Prisma.empty;
  const openedWindowCondition = windowStart
    ? Prisma.sql` AND nl.opened_at >= ${windowStart}`
    : Prisma.empty;
  const analyticsRows = await prisma.$queryRaw<ProjectAnalyticsRow[]>(Prisma.sql`
    SELECT
      n.project_id AS projectId,
      COALESCE(SUM(CASE WHEN nl.status = 'success'${sentWindowCondition} THEN 1 ELSE 0 END), 0) AS sentCount,
      COALESCE(SUM(CASE WHEN nl.status = 'failed'${failedWindowCondition} THEN 1 ELSE 0 END), 0) AS failedCount,
      COALESCE(SUM(CASE WHEN nl.opened_at IS NOT NULL${openedWindowCondition} THEN 1 ELSE 0 END), 0) AS openedCount
    FROM notifications n
    LEFT JOIN notification_logs nl ON nl.notification_id = n.id
    WHERE n.project_id IN (${Prisma.join(projectIds)})
    GROUP BY n.project_id
  `);

  const analyticsByProjectId = new Map(
    analyticsRows.map((row) => {
      const sentCount = toSafeNumber(row.sentCount);
      const failedCount = toSafeNumber(row.failedCount);
      const openedCount = toSafeNumber(row.openedCount);
      const openRate = sentCount === 0 ? 0 : openedCount / sentCount;

      return [
        row.projectId,
        {
          sentCount,
          failedCount,
          openedCount,
          openRate,
        },
      ] satisfies [string, ProjectAnalyticsSummary];
    }),
  );

  return projects.map((project) => ({
    ...project,
    analytics: analyticsByProjectId.get(project.id) ?? {
      sentCount: 0,
      failedCount: 0,
      openedCount: 0,
      openRate: 0,
    },
  }));
}

function generateApiKey() {
  return `pc_${randomBytes(18).toString("hex")}`;
}

function toPrismaJsonValue(value: unknown) {
  if (value === null) {
    return Prisma.DbNull;
  }

  return value as Prisma.InputJsonValue;
}

async function ensureDefaultOwner() {
  return prisma.user.upsert({
    where: { email: DEFAULT_OWNER_EMAIL },
    update: {
      name: DEFAULT_OWNER_NAME,
    },
    create: {
      email: DEFAULT_OWNER_EMAIL,
      name: DEFAULT_OWNER_NAME,
    },
  });
}

export async function listProjects(options: ProjectQueryOptions = {}) {
  const window = parseAnalyticsWindow(options.window);
  const projects = await prisma.project.findMany({
    select: projectSelect,
    orderBy: {
      createdAt: "desc",
    },
  });

  return attachProjectAnalytics(projects, window);
}

export async function getProjectById(
  projectId: string,
  options: ProjectQueryOptions = {},
) {
  const window = parseAnalyticsWindow(options.window);
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: projectSelect,
  });

  if (!project) {
    return null;
  }

  const [projectWithAnalytics] = await attachProjectAnalytics([project], window);
  return projectWithAnalytics;
}

export async function createProject(input: CreateProjectInput) {
  const data = createProjectSchema.parse(input);
  const owner = await ensureDefaultOwner();

  const project = await prisma.project.create({
    data: {
      userId: owner.id,
      name: data.name,
      apiKey: generateApiKey(),
      firebaseCredentials: toPrismaJsonValue(data.firebaseCredentials ?? null),
    },
    select: projectSelect,
  });

  const [projectWithAnalytics] = await attachProjectAnalytics([project], "all");
  return projectWithAnalytics;
}

export async function updateProject(projectId: string, input: UpdateProjectInput) {
  const data = updateProjectSchema.parse(input);
  const current = await prisma.project.findUnique({
    where: { id: projectId },
    select: {
      id: true,
    },
  });

  if (!current) {
    throw new Error("PROJECT_NOT_FOUND");
  }

  const updateData: Prisma.ProjectUpdateInput = {};

  if (data.name !== undefined) {
    updateData.name = data.name;
  }

  if (data.firebaseCredentials !== undefined) {
    updateData.firebaseCredentials = toPrismaJsonValue(data.firebaseCredentials);
  }

  const project = await prisma.project.update({
    where: { id: projectId },
    data: updateData,
    select: projectSelect,
  });

  const [projectWithAnalytics] = await attachProjectAnalytics([project], "all");
  return projectWithAnalytics;
}

export async function deleteProject(projectId: string) {
  const current = await prisma.project.findUnique({
    where: { id: projectId },
    select: { id: true, name: true },
  });

  if (!current) {
    throw new Error("PROJECT_NOT_FOUND");
  }

  await prisma.project.delete({
    where: { id: projectId },
  });

  return current;
}
