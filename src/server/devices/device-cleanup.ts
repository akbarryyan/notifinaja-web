type FirebaseLikeError = {
  code?: string;
  message?: string;
};

function normalize(value?: string) {
  return value?.toLowerCase() ?? "";
}

export function isInvalidFcmTokenError(error: unknown) {
  const candidate = error as FirebaseLikeError | undefined;
  const code = normalize(candidate?.code);
  const message = normalize(candidate?.message);

  return (
    code.includes("invalid-registration-token") ||
    code.includes("registration-token-not-registered") ||
    message.includes("not a valid fcm registration token") ||
    message.includes("registration token is not registered") ||
    message.includes("requested entity was not found")
  );
}
