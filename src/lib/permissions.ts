export type AccessRole = "OWNER" | "EDITOR" | "VIEWER" | "NONE";

export interface AccessDocumentShape {
  ownerId: string;
  shares: Array<{ userId: string; role: "VIEWER" | "EDITOR" }>;
}

export function resolveAccessRole(
  doc: AccessDocumentShape,
  userId: string
): AccessRole {
  if (doc.ownerId === userId) return "OWNER";
  const match = doc.shares.find((s) => s.userId === userId);
  if (!match) return "NONE";
  return match.role;
}

export function canViewDocument(role: AccessRole): boolean {
  return role === "OWNER" || role === "EDITOR" || role === "VIEWER";
}

export function canEditDocument(role: AccessRole): boolean {
  return role === "OWNER" || role === "EDITOR";
}

export function canDeleteDocument(role: AccessRole): boolean {
  return role === "OWNER";
}

export function canManageShares(role: AccessRole): boolean {
  return role === "OWNER";
}
