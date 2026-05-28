import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getMessaging } from "firebase-admin/messaging";

import { ApiError } from "@/src/server/http/api-errors";

type FirebaseServiceAccount = {
  project_id?: string;
  client_email?: string;
  private_key?: string;
};

function parseFirebaseCredentials(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new ApiError(
      "Firebase credentials are missing for this project.",
      400,
    );
  }

  const credentials = value as FirebaseServiceAccount;

  if (
    !credentials.project_id ||
    !credentials.client_email ||
    !credentials.private_key
  ) {
    throw new ApiError(
      "Firebase credentials are incomplete for this project.",
      400,
    );
  }

  return {
    projectId: credentials.project_id,
    clientEmail: credentials.client_email,
    privateKey: credentials.private_key,
  };
}

export function getProjectMessaging(firebaseCredentials: unknown) {
  const credentials = parseFirebaseCredentials(firebaseCredentials);
  const appName = `notifinaja-${credentials.projectId}`;

  const app =
    getApps().find((entry) => entry.name === appName) ??
    initializeApp(
      {
        credential: cert({
          projectId: credentials.projectId,
          clientEmail: credentials.clientEmail,
          privateKey: credentials.privateKey,
        }),
        projectId: credentials.projectId,
      },
      appName,
    );

  return getMessaging(app);
}
