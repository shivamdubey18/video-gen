"use client";
import Link from "next/link";
import { Sparkles, Video } from "lucide-react";
import { useVideos } from "@/lib/data";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader, Spinner } from "@/components/ui/misc";
import { VideoRow } from "@/components/video-row";

export default function VideosPage() {
  const { data, isLoading } = useVideos();
  return (
    <>
      <PageHeader title="Videos" description="Every video across your projects. Status updates live." action={<Link href="/dashboard/create"><Button><Sparkles className="size-4" /> New video</Button></Link>} />
      {isLoading ? (
        <Spinner />
      ) : data?.length ? (
        <Card><ul className="divide-y divide-slate-100">{data.map((v) => <VideoRow key={v.id} video={v} />)}</ul></Card>
      ) : (
        <EmptyState icon={<Video className="size-8" />} title="No videos yet" description="Pick a project, bring your photos or clips, and choose templates." action={<Link href="/dashboard/create"><Button variant="secondary">Create a video</Button></Link>} />
      )}
    </>
  );
}
