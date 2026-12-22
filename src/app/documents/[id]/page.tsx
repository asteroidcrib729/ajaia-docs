import { DocumentEditorClient } from "@/components/DocumentEditorClient";

export default async function DocumentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <DocumentEditorClient documentId={id} />;
}
