import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address.").toLowerCase(),
  password: z.string().min(1, "Password is required."),
});

export const signupSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(80),
  email: z.string().trim().email("Enter a valid email address.").toLowerCase(),
  password: z.string().min(6, "Password must be at least 6 characters.").max(128),
});

export const createDocumentSchema = z.object({
  title: z.string().trim().min(1, "Title cannot be empty.").max(160).optional(),
  contentHtml: z.string().max(2_000_000).optional(),
});

export const updateDocumentSchema = z
  .object({
    title: z.string().trim().min(1, "Title cannot be empty.").max(160).optional(),
    contentHtml: z.string().max(2_000_000).optional(),
  })
  .refine((v) => v.title !== undefined || v.contentHtml !== undefined, {
    message: "Provide at least a title or content update.",
  });

export const shareDocumentSchema = z.object({
  email: z.string().trim().email("Enter a valid collaborator email.").toLowerCase(),
  role: z.enum(["VIEWER", "EDITOR"]).default("EDITOR"),
});
