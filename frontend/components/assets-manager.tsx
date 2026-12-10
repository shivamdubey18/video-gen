"use client";
import { useRef, useState } from "react";
import { ChevronDown, ChevronRight, ImagePlus, Loader2, Mic, RotateCcw, Trash2, Video as VideoIcon, Volume2, VolumeX } from "lucide-react";
import { api } from "@/lib/api/client";
import { useAssets } from "@/lib/data";
import type { Asset } from "@/lib/data/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Select } from "@/components/ui/input";
import { ErrorText } from "@/components/ui/misc";

export const SUGGESTED_TAGS = ["exterior", "aerial", "interior", "living_room", "bedroom", "kitchen", "pool", "gym", "clubhouse", "garden", "amenity", "location"];

const ACCEPT = [
  "image/jpeg", "image/png", "image/webp",
  "video/mp4", "video/quicktime", "video/webm",
  "audio/mpeg", "audio/mp3", "audio/mp4", "audio/x-m4a", "audio/aac", "audio/wav", "audio/x-wav", "audio/wave", "audio/ogg", "audio/webm",
  ".mp3", ".m4a", ".wav", ".ogg",
].join(",");

/** 75.4 -> "1:15" */
export function formatDuration(sec: number | null | undefined) {
  if (sec == null || !Number.isFinite(sec)) return "";
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/**
 * Upload and tag project media: photos, video clips and audio recordings. Tags tell the story
 * writer which photo fits which scene. Clips and recordings are transcribed in the background;
 * the list polls until every transcript is finished.
 */
export function AssetsManager({ projectId, assets, onChange }: { projectId: string; assets: Asset[]; onChange: () => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [tag, setTag] = useState("exterior");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<unknown>();
  // Live list: polls while any transcript is pending. Falls back to the parent's copy until loaded.
  const { data: live, mutate: refreshLive } = useAssets(projectId);
  const list = live ?? assets;

  const changed = () => {
    void refreshLive();
    onChange();
  };

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    const form = new FormData();
    Array.from(files).forEach((f) => form.append("files", f));
    form.append("tags", tag);
    setUploading(true);
    setError(undefined);
    try {
      await api.upload(`/projects/${projectId}/assets`, form);
      changed();
    } catch (e) {
      setError(e);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  const media = list.filter((a) => a.type !== "AUDIO");
  const audio = list.filter((a) => a.type === "AUDIO");

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3 rounded-lg bg-slate-50 p-4">
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium text-slate-700">Tag for this upload</span>
          <Select value={tag} onChange={(e) => setTag(e.target.value)} className="w-44">
            {SUGGESTED_TAGS.map((t) => <option key={t} value={t}>{t.replace("_", " ")}</option>)}
          </Select>
        </label>
        <input ref={fileRef} type="file" multiple accept={ACCEPT} hidden data-testid="asset-upload" onChange={(e) => upload(e.target.files)} />
        <Button onClick={() => fileRef.current?.click()} loading={uploading}>
          <ImagePlus className="size-4" /> Upload photos / clips / audio
        </Button>
        <p className="text-xs text-slate-500">JPG, PNG, WebP, MP4, MOV · MP3, M4A, WAV, OGG · up to 100 MB each. Speech in clips and recordings is transcribed automatically.</p>
      </div>
      <ErrorText error={error} />
      {media.length ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {media.map((a) => <AssetTile key={a.id} asset={a} projectId={projectId} onChange={changed} />)}
        </div>
      ) : (
        <p className="text-sm text-slate-500">No media yet. Upload exterior, amenity and interior photos for the best results.</p>
      )}
      {audio.length ? (
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-medium text-slate-700">Audio recordings</h3>
          {audio.map((a) => <AudioRow key={a.id} asset={a} projectId={projectId} onChange={changed} />)}
        </div>
      ) : null}
    </div>
  );
}

function useAssetActions(asset: Asset, projectId: string, onChange: () => void) {
  const [tags, setTags] = useState(asset.tags.join(", "));
  const save = async () => {
    if (tags === asset.tags.join(", ")) return;
    await api.patch(`/projects/${projectId}/assets/${asset.id}`, { tags });
    onChange();
  };
  const remove = async () => {
    if (!confirm("Remove this media from the project?")) return;
    await api.del(`/projects/${projectId}/assets/${asset.id}`);
    onChange();
  };
  return { tags, setTags, save, remove };
}

function AssetTile({ asset, projectId, onChange }: { asset: Asset; projectId: string; onChange: () => void }) {
  const { tags, setTags, save, remove } = useAssetActions(asset, projectId, onChange);
  const isVideo = asset.type === "VIDEO";
  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
      <div className="relative aspect-[4/5] bg-slate-100">
        {isVideo ? (
          <video src={asset.url} muted preload="metadata" className="size-full object-cover" />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={asset.url} alt={asset.tags.join(", ") || "Project media"} className="size-full object-cover" />
        )}
        {isVideo ? <VideoIcon className="absolute left-2 top-2 size-4 text-[#fff] drop-shadow" /> : null}
        {asset.type === "LOGO" ? <span className="absolute left-2 top-2 rounded bg-white/90 px-1.5 text-xs">Logo</span> : null}
        <button onClick={remove} aria-label="Remove media" className="absolute right-2 top-2 rounded-md bg-white/90 p-1 text-slate-600 hover:text-red-600">
          <Trash2 className="size-4" />
        </button>
      </div>
      {isVideo ? (
        <div className="border-t border-slate-100 px-2 py-1.5">
          <TimedInfo asset={asset} projectId={projectId} onChange={onChange} />
        </div>
      ) : null}
      <Input value={tags} onChange={(e) => setTags(e.target.value)} onBlur={save} aria-label="Tags" className="h-8 rounded-none border-0 border-t text-xs" placeholder="tags, comma separated" />
    </div>
  );
}

function AudioRow({ asset, projectId, onChange }: { asset: Asset; projectId: string; onChange: () => void }) {
  const { tags, setTags, save, remove } = useAssetActions(asset, projectId, onChange);
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-white p-3">
      <div className="flex items-center gap-3">
        <Mic className="size-4 shrink-0 text-slate-500" />
        <audio src={asset.url} controls preload="metadata" className="h-9 min-w-0 flex-1" />
        <button onClick={remove} aria-label="Remove recording" className="rounded-md p-1 text-slate-600 hover:text-red-600">
          <Trash2 className="size-4" />
        </button>
      </div>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1"><TimedInfo asset={asset} projectId={projectId} onChange={onChange} /></div>
        <Input value={tags} onChange={(e) => setTags(e.target.value)} onBlur={save} aria-label="Tags" className="h-8 w-48 text-xs" placeholder="tags, comma separated" />
      </div>
    </div>
  );
}

/** Duration, sound badge, transcript status and the expandable transcript for clips and recordings. */
function TimedInfo({ asset, projectId, onChange }: { asset: Asset; projectId: string; onChange: () => void }) {
  const [open, setOpen] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [error, setError] = useState<unknown>();
  const text = asset.transcript?.text?.trim();

  async function retry() {
    setRetrying(true);
    setError(undefined);
    try {
      await api.post(`/projects/${projectId}/assets/${asset.id}/transcribe`, {});
      onChange();
    } catch (e) {
      setError(e);
    } finally {
      setRetrying(false);
    }
  }

  return (
    <div className="flex flex-col gap-1 text-xs">
      <div className="flex flex-wrap items-center gap-1.5">
        {asset.durationSec != null ? <span className="text-slate-600">{formatDuration(asset.durationSec)}</span> : null}
        {asset.hasAudio === true ? (
          <Badge tone="blue"><Volume2 className="size-3" /> Has sound</Badge>
        ) : asset.hasAudio === false ? (
          <Badge><VolumeX className="size-3" /> Silent</Badge>
        ) : null}
        {asset.transcriptStatus === "pending" ? (
          <Badge tone="amber"><Loader2 className="size-3 animate-spin" /> Transcribing…</Badge>
        ) : asset.transcriptStatus === "done" ? (
          <button type="button" onClick={() => setOpen((o) => !o)} className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700 hover:bg-emerald-100" aria-expanded={open}>
            {open ? <ChevronDown className="size-3" /> : <ChevronRight className="size-3" />} Transcript
          </button>
        ) : asset.transcriptStatus === "failed" ? (
          <>
            <Badge tone="red">Transcript failed</Badge>
            <button type="button" onClick={retry} disabled={retrying} className="inline-flex items-center gap-0.5 text-slate-600 underline hover:text-slate-900 disabled:opacity-50">
              {retrying ? <Loader2 className="size-3 animate-spin" /> : <RotateCcw className="size-3" />} Retry
            </button>
          </>
        ) : null}
      </div>
      {open && asset.transcriptStatus === "done" ? (
        <p className="max-h-40 overflow-y-auto whitespace-pre-wrap rounded bg-slate-50 p-2 text-slate-700">{text || "No speech detected."}</p>
      ) : null}
      <ErrorText error={error} />
    </div>
  );
}
