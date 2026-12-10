import { EditorClient } from "./editor-client";

export default async function EditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <EditorClient videoId={id} />;
}
