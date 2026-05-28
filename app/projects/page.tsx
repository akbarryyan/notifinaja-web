import { revalidatePath } from "next/cache";
import Link from "next/link";

import {
  analyticsWindowOptions,
  createProject,
  deleteProject,
  listProjects,
  parseAnalyticsWindow,
  type ProjectListItem,
  updateProject,
} from "@/src/server/projects/project-service";
import {
  createNotificationCampaign,
  deleteNotificationCampaign,
} from "@/src/server/notifications/notification-campaign-service";
import { sendNotificationCampaignNow } from "@/src/server/notifications/send-now-service";
import { sendTestNotification } from "@/src/server/notifications/test-notification-service";
import { formDataToProjectInput } from "@/src/server/projects/project-form";

export const dynamic = "force-dynamic";

type CampaignSort = "sent-desc" | "open-rate-desc";

function formatPercent(value: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "percent",
    maximumFractionDigits: 1,
  }).format(value);
}

function getOpenRateBadge(openRate: number) {
  if (openRate >= 0.4) {
    return {
      label: "High engagement",
      className: "border-emerald-200 bg-emerald-50 text-emerald-700",
    };
  }

  if (openRate >= 0.15) {
    return {
      label: "Healthy opens",
      className: "border-amber-200 bg-amber-50 text-amber-700",
    };
  }

  if (openRate > 0) {
    return {
      label: "Needs follow-up",
      className: "border-orange-200 bg-orange-50 text-orange-700",
    };
  }

  return {
    label: "No opens yet",
    className: "border-stone-200 bg-stone-100 text-stone-600",
  };
}

function resolveWindowStart(window: ReturnType<typeof parseAnalyticsWindow>) {
  if (window === "7d") {
    return new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  }

  if (window === "30d") {
    return new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  }

  return null;
}

function parseCampaignSort(value: string | null | undefined): CampaignSort {
  if (value === "open-rate-desc") {
    return value;
  }

  return "sent-desc";
}

function buildProjectsHref(
  window: ReturnType<typeof parseAnalyticsWindow>,
  campaignSort: CampaignSort,
) {
  const searchParams = new URLSearchParams();

  if (window !== "all") {
    searchParams.set("window", window);
  }

  if (campaignSort !== "sent-desc") {
    searchParams.set("campaignSort", campaignSort);
  }

  const query = searchParams.toString();
  return query.length > 0 ? `/projects?${query}` : "/projects";
}

async function createProjectAction(formData: FormData) {
  "use server";

  await createProject(formDataToProjectInput(formData));
  revalidatePath("/projects");
}

async function updateProjectAction(formData: FormData) {
  "use server";

  const projectId = String(formData.get("projectId") ?? "");

  if (!projectId) {
    throw new Error("Project ID is required.");
  }

  await updateProject(projectId, formDataToProjectInput(formData));
  revalidatePath("/projects");
}

async function deleteProjectAction(formData: FormData) {
  "use server";

  const projectId = String(formData.get("projectId") ?? "");

  if (!projectId) {
    throw new Error("Project ID is required.");
  }

  await deleteProject(projectId);
  revalidatePath("/projects");
}

async function sendTestNotificationAction(formData: FormData) {
  "use server";

  const projectId = String(formData.get("projectId") ?? "");
  const deviceId = String(formData.get("deviceId") ?? "");
  const title = String(formData.get("title") ?? "Notifinaja Test Push");
  const body = String(
    formData.get("body") ?? "Test notification from Notifinaja backend.",
  );

  if (!projectId || !deviceId) {
    throw new Error("Project ID and device ID are required.");
  }

  await sendTestNotification({
    projectId,
    deviceId,
    title,
    body,
  });

  revalidatePath("/projects");
}

async function createNotificationCampaignAction(formData: FormData) {
  "use server";

  const projectId = String(formData.get("projectId") ?? "");
  const rawTargetType = formData.get("targetType");
  const targetType =
    rawTargetType === "user_identifier" || rawTargetType === "platform"
      ? rawTargetType
      : "all_devices";

  if (!projectId) {
    throw new Error("Project ID is required.");
  }

  await createNotificationCampaign({
    projectId,
    title: String(formData.get("title") ?? ""),
    body: String(formData.get("body") ?? ""),
    imageUrl: String(formData.get("imageUrl") ?? ""),
    deepLink: String(formData.get("deepLink") ?? ""),
    targetType,
    targetValue: String(formData.get("targetValue") ?? ""),
    scheduledAt: String(formData.get("scheduledAt") ?? ""),
  });

  revalidatePath("/projects");
}

async function deleteNotificationCampaignAction(formData: FormData) {
  "use server";

  const notificationId = String(formData.get("notificationId") ?? "");

  if (!notificationId) {
    throw new Error("Notification ID is required.");
  }

  await deleteNotificationCampaign({ notificationId });
  revalidatePath("/projects");
}

async function sendNotificationCampaignNowAction(formData: FormData) {
  "use server";

  const notificationId = String(formData.get("notificationId") ?? "");

  if (!notificationId) {
    throw new Error("Notification ID is required.");
  }

  await sendNotificationCampaignNow(notificationId);
  revalidatePath("/projects");
}

type ProjectsPageProps = {
  searchParams?: Promise<{
    window?: string;
    campaignSort?: string;
  }>;
};

export default async function ProjectsPage({ searchParams }: ProjectsPageProps) {
  let databaseWarning: string | null = null;
  let projects: ProjectListItem[] = [];
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const selectedWindow = parseAnalyticsWindow(resolvedSearchParams?.window);
  const selectedCampaignSort = parseCampaignSort(
    resolvedSearchParams?.campaignSort,
  );
  const selectedWindowOption = analyticsWindowOptions.find(
    (option) => option.value === selectedWindow,
  ) ?? analyticsWindowOptions[2];
  const selectedWindowStart = resolveWindowStart(selectedWindow);

  try {
    projects = await listProjects({ window: selectedWindow });
  } catch {
    databaseWarning =
      "Database belum bisa diakses. Isi kredensial MySQL yang benar di .env agar daftar project dan aksi CRUD bisa berjalan.";
  }

  return (
    <main className="min-h-screen bg-[linear-gradient(180deg,#f7f5ef_0%,#f2efe5_50%,#ece6d8_100%)] px-5 py-10 text-stone-900 sm:px-8 lg:px-12">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-8">
        <section className="overflow-hidden rounded-[2rem] border border-stone-300/70 bg-[#fffdf7] shadow-[0_20px_80px_rgba(73,53,26,0.12)]">
          <div className="grid gap-8 p-6 lg:grid-cols-[1.15fr_0.85fr] lg:p-10">
            <div className="space-y-5">
              <div className="inline-flex rounded-full border border-amber-800/20 bg-amber-700/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.25em] text-amber-900">
                Notifinaja
              </div>
              <div className="space-y-3">
                <h1 className="max-w-2xl font-serif text-4xl leading-tight sm:text-5xl">
                  Project workspace untuk menyiapkan pondasi SaaS push notification.
                </h1>
                <p className="max-w-2xl text-sm leading-7 text-stone-600 sm:text-base">
                  Modul ini sudah menyiapkan create, update, delete, API key
                  generation, dan penyimpanan Firebase service account JSON per
                  project. Auth belum aktif, jadi sementara semua project
                  terhubung ke default owner internal.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xs font-semibold uppercase tracking-[0.22em] text-stone-500">
                  Analytics window
                </span>
                <div className="flex flex-wrap gap-2">
                  {analyticsWindowOptions.map((option) => {
                    const isActive = option.value === selectedWindow;

                    return (
                      <Link
                        key={option.value}
                        href={
                          buildProjectsHref(option.value, selectedCampaignSort)
                        }
                        className={`rounded-full px-4 py-2 text-sm transition ${
                          isActive
                            ? "bg-stone-950 text-white"
                            : "border border-stone-300 bg-white text-stone-700 hover:border-stone-900"
                        }`}
                      >
                        {option.label}
                      </Link>
                    );
                  })}
                </div>
              </div>
            </div>
            <div className="rounded-[1.75rem] border border-stone-200 bg-stone-950 p-5 text-stone-50 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
              <div className="mb-5 flex items-center justify-between">
                <h2 className="text-lg font-semibold">Create Project</h2>
                <span className="rounded-full bg-white/10 px-3 py-1 text-xs text-stone-300">
                  MVP Step 1
                </span>
              </div>
              <form action={createProjectAction} className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm text-stone-300" htmlFor="name">
                    Project name
                  </label>
                  <input
                    id="name"
                    name="name"
                    required
                    minLength={2}
                    className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm outline-none placeholder:text-stone-500 focus:border-amber-400"
                    placeholder="Contoh: Akbar Shopping App"
                  />
                </div>
                <div className="space-y-2">
                  <label
                    className="text-sm text-stone-300"
                    htmlFor="firebaseCredentials"
                  >
                    Firebase credentials JSON
                  </label>
                  <textarea
                    id="firebaseCredentials"
                    name="firebaseCredentials"
                    rows={8}
                    className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 font-mono text-xs outline-none placeholder:text-stone-500 focus:border-amber-400"
                    placeholder='{"type":"service_account","project_id":"your-firebase-project"}'
                  />
                </div>
                <button className="w-full rounded-2xl bg-amber-400 px-4 py-3 text-sm font-semibold text-stone-950 transition hover:bg-amber-300">
                  Simpan project
                </button>
              </form>
            </div>
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {databaseWarning ? (
            <div className="rounded-[1.75rem] border border-amber-200 bg-amber-50 p-5 text-sm leading-7 text-amber-900 md:col-span-2 xl:col-span-3">
              {databaseWarning}
            </div>
          ) : null}

          {projects.length === 0 ? (
            <div className="rounded-[1.75rem] border border-dashed border-stone-300 bg-white/70 p-8 text-sm leading-7 text-stone-600 md:col-span-2 xl:col-span-3">
              Belum ada project. Buat satu project dulu untuk mulai menyiapkan
              API key dan Firebase credential.
            </div>
          ) : null}

          {projects.map((project) => (
            <article
              key={project.id}
              className="flex h-full flex-col rounded-[1.75rem] border border-stone-300/70 bg-white/80 p-5 shadow-[0_16px_50px_rgba(73,53,26,0.08)] backdrop-blur"
            >
              <div className="mb-4 flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-[0.24em] text-stone-500">
                    Project
                  </p>
                  <h2 className="mt-2 text-xl font-semibold text-stone-900">
                    {project.name}
                  </h2>
                </div>
                <span className="rounded-full border border-stone-200 bg-stone-50 px-3 py-1 text-xs text-stone-500">
                  {new Intl.DateTimeFormat("id-ID", {
                    dateStyle: "medium",
                  }).format(project.createdAt)}
                </span>
              </div>

              <div className="mb-5 space-y-3 rounded-2xl bg-stone-950 px-4 py-4 text-stone-100">
                <div>
                  <p className="mb-1 text-[11px] uppercase tracking-[0.24em] text-stone-500">
                    API Key
                  </p>
                  <p className="break-all font-mono text-xs">{project.apiKey}</p>
                </div>
                <div>
                  <p className="mb-1 text-[11px] uppercase tracking-[0.24em] text-stone-500">
                    Owner
                  </p>
                  <p className="text-sm text-stone-300">
                    {project.user.name ?? project.user.email}
                  </p>
                </div>
              </div>

              <div className="mb-5 rounded-2xl border border-stone-200 bg-[#fff8ea] p-4">
                <p className="mb-3 text-[11px] uppercase tracking-[0.24em] text-stone-500">
                  Analytics Ringkas
                </p>
                <p className="mb-3 text-xs leading-6 text-stone-600">
                  Menampilkan performa untuk{" "}
                  <span className="font-semibold text-stone-800">
                    {selectedWindowOption.label.toLowerCase()}
                  </span>
                  .
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-white px-4 py-3">
                    <p className="text-[11px] uppercase tracking-[0.18em] text-stone-500">
                      Sent
                    </p>
                    <p className="mt-2 text-2xl font-semibold text-stone-900">
                      {project.analytics.sentCount}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white px-4 py-3">
                    <p className="text-[11px] uppercase tracking-[0.18em] text-stone-500">
                      Failed
                    </p>
                    <p className="mt-2 text-2xl font-semibold text-red-700">
                      {project.analytics.failedCount}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white px-4 py-3">
                    <p className="text-[11px] uppercase tracking-[0.18em] text-stone-500">
                      Opened
                    </p>
                    <p className="mt-2 text-2xl font-semibold text-emerald-700">
                      {project.analytics.openedCount}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white px-4 py-3">
                    <p className="text-[11px] uppercase tracking-[0.18em] text-stone-500">
                      Open Rate
                    </p>
                    <p className="mt-2 text-2xl font-semibold text-stone-900">
                      {new Intl.NumberFormat("id-ID", {
                        style: "percent",
                        maximumFractionDigits: 1,
                      }).format(project.analytics.openRate)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mb-5 rounded-2xl border border-stone-200 bg-stone-50 p-4">
                <p className="mb-2 text-[11px] uppercase tracking-[0.24em] text-stone-500">
                  Flutter Registration Payload
                </p>
                <pre className="overflow-x-auto whitespace-pre-wrap break-all font-mono text-[11px] leading-6 text-stone-700">
{`POST /api/devices/register
{
  "apiKey": "${project.apiKey}",
  "fcmToken": "<FCM_TOKEN>",
  "platform": "android",
  "userIdentifier": "user_123",
  "appVersion": "1.0.0",
  "deviceModel": "Pixel 8"
}`}
                </pre>
              </div>

              <form action={updateProjectAction} className="space-y-3">
                <input type="hidden" name="projectId" value={project.id} />
                <div className="space-y-2">
                  <label className="text-sm text-stone-700" htmlFor={`name-${project.id}`}>
                    Project name
                  </label>
                  <input
                    id={`name-${project.id}`}
                    name="name"
                    defaultValue={project.name}
                    className="w-full rounded-2xl border border-stone-300 bg-white px-4 py-3 text-sm outline-none focus:border-stone-950"
                  />
                </div>
                <div className="space-y-2">
                  <label
                    className="text-sm text-stone-700"
                    htmlFor={`firebase-${project.id}`}
                  >
                    Firebase credentials JSON
                  </label>
                  <textarea
                    id={`firebase-${project.id}`}
                    name="firebaseCredentials"
                    rows={8}
                    defaultValue={
                      project.firebaseCredentials
                        ? JSON.stringify(project.firebaseCredentials, null, 2)
                        : ""
                    }
                    className="w-full rounded-2xl border border-stone-300 bg-white px-4 py-3 font-mono text-xs outline-none focus:border-stone-950"
                  />
                </div>
                <button className="w-full rounded-2xl border border-stone-900 px-4 py-3 text-sm font-semibold text-stone-900 transition hover:bg-stone-900 hover:text-white">
                  Update project
                </button>
              </form>

              <form action={deleteProjectAction} className="mt-3">
                <input type="hidden" name="projectId" value={project.id} />
                <button className="w-full rounded-2xl border border-red-200 px-4 py-3 text-sm font-semibold text-red-700 transition hover:bg-red-50">
                  Delete project
                </button>
              </form>

              <div className="mt-5 border-t border-stone-200 pt-5">
                <div className="mb-3">
                  <p className="text-xs uppercase tracking-[0.24em] text-stone-500">
                    Registered Devices
                  </p>
                </div>

                {project.devices.length === 0 ? (
                  <p className="rounded-2xl bg-stone-50 px-4 py-4 text-sm leading-7 text-stone-500">
                    Belum ada device terdaftar untuk project ini.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {project.devices.map((device) => (
                      <div
                        key={device.id}
                        className="rounded-[1.5rem] border border-stone-200 bg-stone-50 p-4"
                      >
                        <div className="mb-3 space-y-2">
                          <p className="text-sm font-semibold text-stone-900">
                            {device.deviceModel ?? "Unknown device"}
                          </p>
                          <div className="space-y-1 text-xs leading-6 text-stone-600">
                            <p>
                              <span className="font-semibold text-stone-700">
                                Device ID:
                              </span>{" "}
                              {device.id}
                            </p>
                            <p>
                              <span className="font-semibold text-stone-700">
                                Platform:
                              </span>{" "}
                              {device.platform}
                            </p>
                            <p>
                              <span className="font-semibold text-stone-700">
                                User:
                              </span>{" "}
                              {device.userIdentifier ?? "-"}
                            </p>
                            <p>
                              <span className="font-semibold text-stone-700">
                                Last active:
                              </span>{" "}
                              {device.lastActiveAt
                                ? new Intl.DateTimeFormat("id-ID", {
                                    dateStyle: "medium",
                                    timeStyle: "short",
                                  }).format(device.lastActiveAt)
                                : "-"}
                            </p>
                          </div>
                        </div>

                        <form
                          action={sendTestNotificationAction}
                          className="space-y-3"
                        >
                          <input type="hidden" name="projectId" value={project.id} />
                          <input type="hidden" name="deviceId" value={device.id} />
                          <div className="space-y-2">
                            <label
                              className="text-sm text-stone-700"
                              htmlFor={`test-title-${device.id}`}
                            >
                              Test title
                            </label>
                            <input
                              id={`test-title-${device.id}`}
                              name="title"
                              defaultValue="Notifinaja Test Push"
                              className="w-full rounded-2xl border border-stone-300 bg-white px-4 py-3 text-sm outline-none focus:border-stone-950"
                            />
                          </div>
                          <div className="space-y-2">
                            <label
                              className="text-sm text-stone-700"
                              htmlFor={`test-body-${device.id}`}
                            >
                              Test body
                            </label>
                            <textarea
                              id={`test-body-${device.id}`}
                              name="body"
                              rows={3}
                              defaultValue="Test notification from Notifinaja backend."
                              className="w-full rounded-2xl border border-stone-300 bg-white px-4 py-3 text-sm outline-none focus:border-stone-950"
                            />
                          </div>
                          <button className="w-full rounded-2xl bg-stone-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-stone-700">
                            Send test notification
                          </button>
                        </form>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-5 border-t border-stone-200 pt-5">
                <div className="mb-4">
                  <p className="text-xs uppercase tracking-[0.24em] text-stone-500">
                    Notification Campaigns
                  </p>
                </div>

                <form
                  action={createNotificationCampaignAction}
                  className="space-y-3 rounded-[1.5rem] border border-stone-200 bg-stone-50 p-4"
                >
                  <input type="hidden" name="projectId" value={project.id} />
                  <div className="space-y-2">
                    <label
                      className="text-sm text-stone-700"
                      htmlFor={`campaign-title-${project.id}`}
                    >
                      Title
                    </label>
                    <input
                      id={`campaign-title-${project.id}`}
                      name="title"
                      defaultValue="Promo spesial dari Notifinaja"
                      className="w-full rounded-2xl border border-stone-300 bg-white px-4 py-3 text-sm outline-none focus:border-stone-950"
                    />
                  </div>
                  <div className="space-y-2">
                    <label
                      className="text-sm text-stone-700"
                      htmlFor={`campaign-body-${project.id}`}
                    >
                      Body
                    </label>
                    <textarea
                      id={`campaign-body-${project.id}`}
                      name="body"
                      rows={3}
                      defaultValue="Cek update terbaru dan penawaran hari ini di aplikasi Anda."
                      className="w-full rounded-2xl border border-stone-300 bg-white px-4 py-3 text-sm outline-none focus:border-stone-950"
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-2">
                      <label
                        className="text-sm text-stone-700"
                        htmlFor={`campaign-target-type-${project.id}`}
                      >
                        Target type
                      </label>
                      <select
                        id={`campaign-target-type-${project.id}`}
                        name="targetType"
                        defaultValue="all_devices"
                        className="w-full rounded-2xl border border-stone-300 bg-white px-4 py-3 text-sm outline-none focus:border-stone-950"
                      >
                        <option value="all_devices">All devices</option>
                        <option value="user_identifier">User identifier</option>
                        <option value="platform">Platform</option>
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label
                        className="text-sm text-stone-700"
                        htmlFor={`campaign-target-value-${project.id}`}
                      >
                        Target value
                      </label>
                      <input
                        id={`campaign-target-value-${project.id}`}
                        name="targetValue"
                        placeholder="Contoh: user_123 atau android"
                        className="w-full rounded-2xl border border-stone-300 bg-white px-4 py-3 text-sm outline-none focus:border-stone-950"
                      />
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-2">
                      <label
                        className="text-sm text-stone-700"
                        htmlFor={`campaign-image-${project.id}`}
                      >
                        Image URL
                      </label>
                      <input
                        id={`campaign-image-${project.id}`}
                        name="imageUrl"
                        placeholder="https://example.com/banner.png"
                        className="w-full rounded-2xl border border-stone-300 bg-white px-4 py-3 text-sm outline-none focus:border-stone-950"
                      />
                    </div>
                    <div className="space-y-2">
                      <label
                        className="text-sm text-stone-700"
                        htmlFor={`campaign-deeplink-${project.id}`}
                      >
                        Deep link
                      </label>
                      <input
                        id={`campaign-deeplink-${project.id}`}
                        name="deepLink"
                        placeholder="myapp://promo/summer"
                        className="w-full rounded-2xl border border-stone-300 bg-white px-4 py-3 text-sm outline-none focus:border-stone-950"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label
                      className="text-sm text-stone-700"
                      htmlFor={`campaign-scheduled-${project.id}`}
                    >
                      Scheduled at
                    </label>
                    <input
                      id={`campaign-scheduled-${project.id}`}
                      name="scheduledAt"
                      type="datetime-local"
                      className="w-full rounded-2xl border border-stone-300 bg-white px-4 py-3 text-sm outline-none focus:border-stone-950"
                    />
                  </div>
                  <button className="w-full rounded-2xl bg-amber-500 px-4 py-3 text-sm font-semibold text-stone-950 transition hover:bg-amber-400">
                    Create notification campaign
                  </button>
                </form>

                <div className="mt-4 space-y-3">
                  <div className="rounded-[1.5rem] border border-dashed border-stone-300 bg-stone-50 p-4 text-sm leading-7 text-stone-600">
                    Campaign dengan field <span className="font-semibold text-stone-800">Scheduled at</span> akan disimpan dengan status <span className="font-semibold text-stone-800">scheduled</span>. Untuk sekarang, pemrosesan jadwal dijalankan lewat trigger internal backend, sehingga cocok untuk cron job atau worker terpisah.
                  </div>
                  <div className="flex flex-wrap items-center gap-3 rounded-[1.5rem] border border-stone-200 bg-[#faf7ef] p-4 text-sm text-stone-700">
                    <span className="text-xs font-semibold uppercase tracking-[0.22em] text-stone-500">
                      Campaign sort
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {[
                        {
                          value: "sent-desc" as const,
                          label: "Sent terbaru",
                        },
                        {
                          value: "open-rate-desc" as const,
                          label: "Open rate tertinggi",
                        },
                      ].map((option) => {
                        const isActive = option.value === selectedCampaignSort;

                        return (
                          <Link
                            key={option.value}
                            href={buildProjectsHref(selectedWindow, option.value)}
                            className={`rounded-full px-4 py-2 text-sm transition ${
                              isActive
                                ? "bg-stone-950 text-white"
                                : "border border-stone-300 bg-white text-stone-700 hover:border-stone-900"
                            }`}
                          >
                            {option.label}
                          </Link>
                        );
                      })}
                    </div>
                  </div>

                  {project.notifications.length === 0 ? (
                    <p className="rounded-2xl bg-stone-50 px-4 py-4 text-sm leading-7 text-stone-500">
                      Belum ada notification campaign untuk project ini.
                    </p>
                  ) : (
                    [...project.notifications]
                      .map((notification) => {
                        const relevantLogs = notification.logs.filter((log) => {
                          if (!selectedWindowStart) {
                            return true;
                          }

                          const sentReference = log.sentAt ?? log.createdAt;
                          const openedReference = log.openedAt;

                          return Boolean(
                            (sentReference && sentReference >= selectedWindowStart) ||
                              (openedReference && openedReference >= selectedWindowStart),
                          );
                        });
                        const sentCount = relevantLogs.filter(
                          (log) => log.status === "success",
                        ).length;
                        const failedCount = relevantLogs.filter(
                          (log) => log.status === "failed",
                        ).length;
                        const openedCount = relevantLogs.filter(
                          (log) => log.openedAt,
                        ).length;
                        const openRate =
                          sentCount === 0 ? 0 : openedCount / sentCount;

                        return {
                          notification,
                          relevantLogs,
                          sentCount,
                          failedCount,
                          openedCount,
                          openRate,
                        };
                      })
                      .sort((left, right) => {
                        if (selectedCampaignSort === "open-rate-desc") {
                          if (right.openRate !== left.openRate) {
                            return right.openRate - left.openRate;
                          }

                          if (right.openedCount !== left.openedCount) {
                            return right.openedCount - left.openedCount;
                          }
                        }

                        const leftTime = (
                          left.notification.sentAt ?? left.notification.createdAt
                        ).getTime();
                        const rightTime = (
                          right.notification.sentAt ?? right.notification.createdAt
                        ).getTime();

                        return rightTime - leftTime;
                      })
                      .map(
                        ({
                          notification,
                          relevantLogs,
                          sentCount,
                          failedCount,
                          openedCount,
                          openRate,
                        }) => {
                          const engagementBadge = getOpenRateBadge(openRate);

                          return (
                        <div
                          key={notification.id}
                          className="rounded-[1.5rem] border border-stone-200 bg-white p-4"
                        >
                        <div className="mb-2 flex items-start justify-between gap-3">
                          <div>
                            <p className="text-sm font-semibold text-stone-900">
                              {notification.title}
                            </p>
                            <p className="mt-1 text-xs uppercase tracking-[0.18em] text-stone-500">
                              {notification.status}
                            </p>
                          </div>
                          <div className="flex gap-2">
                            {notification.status !== "sent" ? (
                              <form action={sendNotificationCampaignNowAction}>
                                <input
                                  type="hidden"
                                  name="notificationId"
                                  value={notification.id}
                                />
                                <button className="rounded-full border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-50">
                                  Send now
                                </button>
                              </form>
                            ) : null}
                            <form action={deleteNotificationCampaignAction}>
                              <input
                                type="hidden"
                                name="notificationId"
                                value={notification.id}
                              />
                              <button className="rounded-full border border-red-200 px-3 py-1 text-xs font-semibold text-red-700 transition hover:bg-red-50">
                                Delete
                              </button>
                            </form>
                          </div>
                        </div>
                        <p className="text-sm leading-7 text-stone-600">
                          {notification.body}
                        </p>
                        <div className="mt-4 rounded-[1.25rem] border border-stone-200 bg-stone-50 p-4">
                          <div className="mb-3 flex items-start justify-between gap-3">
                            <div>
                              <p className="text-[11px] uppercase tracking-[0.24em] text-stone-500">
                                Recent Performance
                              </p>
                              <p className="mt-1 text-xs leading-6 text-stone-600">
                                Berdasarkan window{" "}
                                <span className="font-semibold text-stone-800">
                                  {selectedWindowOption.label.toLowerCase()}
                                </span>
                                .
                              </p>
                            </div>
                            <span
                              className={`rounded-full border px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] ${engagementBadge.className}`}
                            >
                              {engagementBadge.label}
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-3">
                            <div className="rounded-2xl bg-white px-4 py-3">
                              <p className="text-[11px] uppercase tracking-[0.18em] text-stone-500">
                                Sent
                              </p>
                              <p className="mt-2 text-xl font-semibold text-stone-900">
                                {sentCount}
                              </p>
                            </div>
                            <div className="rounded-2xl bg-white px-4 py-3">
                              <p className="text-[11px] uppercase tracking-[0.18em] text-stone-500">
                                Failed
                              </p>
                              <p className="mt-2 text-xl font-semibold text-red-700">
                                {failedCount}
                              </p>
                            </div>
                            <div className="rounded-2xl bg-white px-4 py-3">
                              <p className="text-[11px] uppercase tracking-[0.18em] text-stone-500">
                                Opened
                              </p>
                              <p className="mt-2 text-xl font-semibold text-emerald-700">
                                {openedCount}
                              </p>
                            </div>
                            <div className="rounded-2xl bg-white px-4 py-3">
                              <p className="text-[11px] uppercase tracking-[0.18em] text-stone-500">
                                Open Rate
                              </p>
                              <p className="mt-2 text-xl font-semibold text-stone-900">
                                {formatPercent(openRate)}
                              </p>
                            </div>
                          </div>
                          <div className="mt-4 space-y-2">
                            <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.18em] text-stone-500">
                              <span>Open Rate Bar</span>
                              <span>{formatPercent(openRate)}</span>
                            </div>
                            <div className="h-3 overflow-hidden rounded-full bg-stone-200">
                              <div
                                className={`h-full rounded-full transition-all ${
                                  openRate >= 0.4
                                    ? "bg-emerald-500"
                                    : openRate >= 0.15
                                      ? "bg-amber-500"
                                      : openRate > 0
                                        ? "bg-orange-400"
                                        : "bg-stone-300"
                                }`}
                                style={{
                                  width: `${Math.max(6, Math.min(openRate * 100, 100))}%`,
                                }}
                              />
                            </div>
                            <div className="flex items-center justify-between text-xs text-stone-500">
                              <span>{openedCount} opened</span>
                              <span>{sentCount} sent</span>
                            </div>
                          </div>
                        </div>
                        <div className="mt-3 space-y-1 text-xs leading-6 text-stone-500">
                          <p>
                            <span className="font-semibold text-stone-700">
                              Target:
                            </span>{" "}
                            {notification.targetType}
                            {notification.targetValue
                              ? ` (${notification.targetValue})`
                              : ""}
                          </p>
                          <p>
                            <span className="font-semibold text-stone-700">
                              Created:
                            </span>{" "}
                            {new Intl.DateTimeFormat("id-ID", {
                              dateStyle: "medium",
                              timeStyle: "short",
                            }).format(notification.createdAt)}
                          </p>
                          <p>
                            <span className="font-semibold text-stone-700">
                              Scheduled:
                            </span>{" "}
                            {notification.scheduledAt
                              ? new Intl.DateTimeFormat("id-ID", {
                                  dateStyle: "medium",
                                  timeStyle: "short",
                                }).format(notification.scheduledAt)
                              : "-"}
                          </p>
                          <p>
                            <span className="font-semibold text-stone-700">
                              Sent:
                            </span>{" "}
                            {notification.sentAt
                              ? new Intl.DateTimeFormat("id-ID", {
                                  dateStyle: "medium",
                                  timeStyle: "short",
                                }).format(notification.sentAt)
                              : "-"}
                          </p>
                          <p>
                            <span className="font-semibold text-stone-700">
                              Deliveries tracked:
                            </span>{" "}
                            {relevantLogs.length}
                          </p>
                          <p>
                            <span className="font-semibold text-stone-700">
                              Opened:
                            </span>{" "}
                            {openedCount}
                          </p>
                          <p>
                            <span className="font-semibold text-stone-700">
                              Open rate:
                            </span>{" "}
                            {formatPercent(openRate)}
                          </p>
                        </div>
                        </div>
                          );
                        },
                      )
                  )}
                </div>
              </div>
            </article>
          ))}
        </section>
      </div>
    </main>
  );
}
