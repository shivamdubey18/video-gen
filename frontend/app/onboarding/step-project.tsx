"use client";
import { api } from "@/lib/api/client";
import type { Project } from "@/lib/data/types";
import { ProjectForm } from "@/components/project-form";

export function StepProject({ onDone }: { onDone: (projectId: string) => void }) {
  return (
    <>
      <h2 className="mb-1 font-semibold">Tell us about the project</h2>
      <p className="mb-5 text-sm text-slate-500">The story is written only from these facts.</p>
      <ProjectForm
        submitLabel="Continue"
        onSubmit={async (input) => {
          const p = await api.post<Project>("/projects", input);
          onDone(p.id);
        }}
      />
    </>
  );
}
