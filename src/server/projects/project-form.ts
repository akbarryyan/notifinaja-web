export function formDataToProjectInput(formData: FormData) {
  return {
    name: String(formData.get("name") ?? ""),
    firebaseCredentials: String(formData.get("firebaseCredentials") ?? ""),
  };
}
