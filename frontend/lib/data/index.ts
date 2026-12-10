"use client";
import { useMemo } from "react";
import useSWR from "swr";
import { fetcher } from "@/lib/api/client";
import {
  type Asset,
  BUSY_STATUSES,
  type CreditsSummary,
  type Me,
  type MusicTrack,
  type Org,
  type Preview,
  type Project,
  type ProjectWithRelations,
  type Template,
  type Video,
  type VideoDetail,
} from "./types";

export * from "./types";

export const useMe = () => useSWR<Me>("/auth/me", fetcher);
export const useOrg = () => useSWR<Org>("/orgs/me", fetcher);
export const useProjects = () => useSWR<Project[]>("/projects?pageSize=100", fetcher);
export const useProject = (id?: string) => useSWR<ProjectWithRelations>(id ? `/projects/${id}` : null, fetcher);

/** Photos from the most recent project, for template previews. Empty until the user uploads some. */
export function useSampleMedia() {
  const { data: projects } = useProjects();
  const { data: project } = useProject(projects?.[0]?.id);
  return useMemo(
    () => (project?.assets ?? []).filter((a) => a.type === "IMAGE").slice(0, 6).map((a) => ({ url: a.url, type: "image" as const })),
    [project],
  );
}
export const useTemplates = () => useSWR<Template[]>("/templates", fetcher);
export const useMusic = () => useSWR<MusicTrack[]>("/music", fetcher);
export const useCredits = () => useSWR<CreditsSummary>("/credits?pageSize=50", fetcher);
export const usePreview = (videoId?: string) =>
  useSWR<Preview>(videoId ? `/videos/${videoId}/preview` : null, fetcher, { revalidateOnFocus: false });

/** Polls every 3s while any listed video is being scripted/voiced/rendered. */
export const useVideos = (projectId?: string) =>
  useSWR<Video[]>(`/videos?pageSize=100${projectId ? `&projectId=${projectId}` : ""}`, fetcher, {
    refreshInterval: (data) => (data?.some((v) => BUSY_STATUSES.includes(v.status)) ? 3000 : 0),
  });

export const useVideo = (id?: string) =>
  useSWR<VideoDetail>(id ? `/videos/${id}` : null, fetcher, {
    refreshInterval: (data) => (data && BUSY_STATUSES.includes(data.status) ? 2000 : 0),
  });

/** Videos created together from several templates; polls while any is busy. */
export const useBatch = (batchId?: string | null) =>
  useSWR<Video[]>(batchId ? `/videos?pageSize=10&batchId=${batchId}` : null, fetcher, {
    refreshInterval: (data) => (data?.some((v) => BUSY_STATUSES.includes(v.status)) ? 3000 : 0),
  });

/** A project's files; polls while any clip/recording is still being transcribed. */
export const useAssets = (projectId?: string) =>
  useSWR<Asset[]>(projectId ? `/projects/${projectId}/assets` : null, fetcher, {
    refreshInterval: (data) => (data?.some((a) => a.transcriptStatus === "pending") ? 3000 : 0),
  });
