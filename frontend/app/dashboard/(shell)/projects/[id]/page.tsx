"use client";
import { use, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MapPin, Sparkles, Trash2 } from "lucide-react";
import { api } from "@/lib/api/client";
import { useProject, useVideos } from "@/lib/data";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState, Spinner } from "@/components/ui/misc";
import { ProjectForm } from "@/components/project-form";
import { AssetsManager } from "@/components/assets-manager";
import { VideoRow } from "@/components/video-row";
import { cn } from "@/lib/utils";

const TABS = ["Media", "Videos", "Details"] as const;

export default function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { data: project, mutate, isLoading } = useProject(id);
  const { data: videos } = useVideos(id);
  const [tab, setTab] = useState<(typeof TABS)[number]>("Media");

  if (isLoading || !project) return <Spinner />;
  const mediaCount = project.assets.filter((a) => a.type === "IMAGE" || a.type === "VIDEO").length;
  const createHref = `/dashboard/create?projectId=${id}`;

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold">{project.name}</h1>
          <p className="mt-1 flex items-center gap-1 text-sm text-slate-500"><MapPin className="size-3.5" /> {project.location}</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="ghost"
            onClick={async () => {
              if (!confirm(`Delete ${project.name} and all its videos?`)) return;
              await api.del(`/projects/${id}`);
              router.replace("/dashboard/projects");
            }}
            aria-label="Delete project"
          >
            <Trash2 className="size-4" />
          </Button>
          <Link href={createHref} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-ink-900 px-4 text-sm font-medium text-white hover:bg-slate-800">
            <Sparkles className="size-4" /> Create video
          </Link>
        </div>
      </div>

      <div className="mb-4 flex gap-1 border-b border-slate-200">
        {TABS.map((t) => (
          <button key={t} onClick={() => setTab(t)} className={cn("-mb-px border-b-2 px-4 py-2 text-sm font-medium", tab === t ? "border-ink-900 text-slate-900" : "border-transparent text-slate-500 hover:text-slate-800")}>
            {t}
            {t === "Media" ? ` (${mediaCount})` : t === "Videos" ? ` (${videos?.length ?? 0})` : ""}
          </button>
        ))}
      </div>

      {tab === "Media" ? (
        <Card className="p-5">
          <AssetsManager projectId={id} assets={project.assets} onChange={() => mutate()} />
        </Card>
      ) : tab === "Videos" ? (
        videos?.length ? (
          <Card><ul className="divide-y divide-slate-100">{videos.map((v) => <VideoRow key={v.id} video={v} />)}</ul></Card>
        ) : (
          <EmptyState title="No videos for this project yet" action={<Link href={createHref} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-ink-900 px-4 text-sm font-medium text-white hover:bg-slate-800">Create video</Link>} />
        )
      ) : (
        <Card>
          <CardHeader title="Project details" description="The story uses only these facts. Nothing is invented." />
          <div className="p-5">
            <ProjectForm
              initial={project}
              submitLabel="Save changes"
              onSubmit={async (input) => {
                await api.patch(`/projects/${id}`, input);
                await mutate();
              }}
            />
          </div>
        </Card>
      )}
    </>
  );
}
