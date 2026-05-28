import { z } from "zod";

const firebaseCredentialsField = z
  .unknown()
  .transform((value, ctx) => {
    if (value === undefined || value === null || value === "") {
      return null;
    }

    if (typeof value === "string") {
      try {
        return JSON.parse(value) as unknown;
      } catch {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Firebase credentials must be valid JSON.",
        });

        return z.NEVER;
      }
    }

    return value;
  })
  .refine(
    (value) =>
      value === null || (typeof value === "object" && !Array.isArray(value)),
    {
      message: "Firebase credentials must be a JSON object.",
    },
  );

export const createProjectSchema = z.object({
  name: z.string().trim().min(2, "Project name must be at least 2 characters."),
  firebaseCredentials: firebaseCredentialsField.optional(),
});

export const updateProjectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Project name must be at least 2 characters.")
    .optional(),
  firebaseCredentials: firebaseCredentialsField.optional(),
});

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
