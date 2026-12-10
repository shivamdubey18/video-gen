"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Building2, MapPin, Plus } from "lucide-react";
import { api } from "@/lib/api/client";
import { useProjects, type Project } from "@/lib/data";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Modal } from "@/components/ui/modal";
import { EmptyState, PageHeader, Spinner } from "@/components/ui/misc";
import { ProjectForm } from "@/components/project-form";

function ProjectsPageInner() {
  const router = useRouter();
  const params = useSearchParams();
  const { data, isLoading, mutate } = useProjects();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(params.get("new") === "1"), [params]);

  return (
    <>
      <PageHeader
        title="Projects"
        description="Each project holds the property facts and media your videos are made from."
        action={
          <Button onClick={() => setOpen(true)}>
            <Plus className="size-4" /> New project
          </Button>
        }
      />
      {isLoading ? (
        <Spinner />
      ) : data?.length ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.map((p) => <ProjectCard key={p.id} project={p} />)}
        </div>
      ) : (
        <EmptyState icon={<Building2 className="size-8" />} title="No projects yet" description="Create your first project to start making videos." action={<Button onClick={() => setOpen(true)}>Create project</Button>} />
      )}
      <Modal open={open} onClose={() => { setOpen(false); router.replace("/dashboard/projects"); }} title="New project">
        <div className="max-h-[70vh] overflow-y-auto pr-1">
          <ProjectForm
            submitLabel="Create project"
            onSubmit={async (input) => {
              const p = await api.post<Project>("/projects", input);
              await mutate();
              router.push(`/dashboard/projects/${p.id}`);
            }}
          />
        </div>
      </Modal>
    </>
  );
}

function ProjectCard({ project: p }: { project: Project }) {
  return (
    <Link href={`/dashboard/projects/${p.id}`}>
      <Card className="h-full p-5 transition-shadow hover:shadow-md">
        <p className="font-display text-lg font-semibold">{p.name}</p>
        <p className="mt-1 flex items-center gap-1 text-sm text-slate-500">
          <MapPin className="size-3.5" /> {p.location}
        </p>
        <p className="mt-4 text-xs text-slate-500">
          {p._count?.assets ?? 0} media · {p._count?.videos ?? 0} videos
        </p>
      </Card>
    </Link>
  );
}

export default function ProjectsPage() {
  return (
    <Suspense>
      <ProjectsPageInner />
    </Suspense>
  );
}
