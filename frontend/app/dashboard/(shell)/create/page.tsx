"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { PageHeader } from "@/components/ui/misc";
import { CreateWizard } from "@/components/create-wizard/wizard";

function CreatePageInner() {
  const params = useSearchParams();
  return <CreateWizard initialProjectId={params.get("projectId") ?? undefined} />;
}

export default function CreatePage() {
  return (
    <>
      <PageHeader title="Create a video" description="Pick a project, bring your content, choose templates and audio, then generate." />
      <Suspense>
        <CreatePageInner />
      </Suspense>
    </>
  );
}
