"use client";
import Link from "next/link";
import { Building2, Plus, Video } from "lucide-react";
import { useMe, useProjects, useVideos } from "@/lib/data";
import { Card, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader, Spinner } from "@/components/ui/misc";
import { VideoRow } from "@/components/video-row";

export default function Overview() {
  const { data: me } = useMe();
  const { data: projects } = useProjects();
  const { data: videos, isLoading } = useVideos();

  return (
    <>
      <PageHeader
        title={`Hi${me ? `, ${me.name.split(" ")[0]}` : ""}`}
        description="Create a project, upload photos, and generate your first ad."
        action={
          <Link href="/dashboard/projects?new=1">
            <Button>
              <Plus className="size-4" /> New project
            </Button>
          </Link>
        }
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Stat label="Projects" value={projects?.length} />
        <Stat label="Videos" value={videos?.length} />
        <Stat label="Credits left" value={me?.org.credits} />
      </div>
      <Card>
        <CardHeader title="Recent videos" action={<Link href="/dashboard/videos" className="text-sm text-slate-500 hover:text-slate-900">View all</Link>} />
        {isLoading ? (
          <Spinner />
        ) : videos?.length ? (
          <ul className="divide-y divide-slate-100">{videos.slice(0, 6).map((v) => <VideoRow key={v.id} video={v} />)}</ul>
        ) : (
          <div className="p-5">
            <EmptyState
              icon={projects?.length ? <Video className="size-8" /> : <Building2 className="size-8" />}
              title={projects?.length ? "No videos yet" : "Start with a project"}
              description={projects?.length ? "Pick a project, bring your photos or clips, and choose templates." : "Add the property details and photos once, then make as many videos as you like."}
              action={<Link href={projects?.length ? "/dashboard/create" : "/dashboard/projects?new=1"}><Button variant="secondary">{projects?.length ? "Create a video" : "Create project"}</Button></Link>}
            />
          </div>
        )}
      </Card>
    </>
  );
}

const Stat = ({ label, value }: { label: string; value?: number }) => (
  <Card className="p-5">
    <p className="text-sm text-slate-500">{label}</p>
    <p className="mt-1 text-2xl font-semibold">{value ?? "–"}</p>
  </Card>
);
