export type UserDTO = {
  id: string;
  name: string;
  email: string;
  avatarColor: string;
};

export type ShareDTO = {
  id: string;
  userId?: string;
  role: "VIEWER" | "EDITOR";
  user: UserDTO;
};

export type DocumentSummaryDTO = {
  id: string;
  title: string;
  sourceFileName: string | null;
  sourceFileType: string | null;
  createdAt: string;
  updatedAt: string;
  owner: UserDTO;
  shares: ShareDTO[];
  accessRole: "OWNER" | "EDITOR" | "VIEWER";
};

export type DocumentDetailDTO = DocumentSummaryDTO & {
  ownerId: string;
  contentHtml: string;
};

export function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");
}

export function formatRelativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return "Just now";
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const d = Math.floor(hr / 24);
  if (d < 7) return `${d}d ago`;
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
