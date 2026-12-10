"use client";
import { useState } from "react";
import { ArrowDown, ArrowUp, Check, Clapperboard, FileText, Film, Video as VideoIcon, Volume2, VolumeX } from "lucide-react";
import { useAssets, type Asset } from "@/lib/data";
import { Badge } from "@/components/ui/badge";
import { Input, Textarea } from "@/components/ui/input";
import { ErrorText, Spinner } from "@/components/ui/misc";
import { cn } from "@/lib/utils";
import { Choice, Dropzone, Section, TranscriptBadge, fmtSec, uploadAssets } from "./shared";
import { MAX_CLIPS, MAX_TEXT, round, useWizard, type ClipItem } from "./store";

const MEDIA_ACCEPT = "image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm";

export function StepContent() {
  const projectId = useWizard((s) => s.projectId)!;
  const { data: assets, isLoading, mutate } = useAssets(projectId);
  const s = useWizard();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<unknown>();

  async function upload(files: File[]) {
    setUploading(true);
    setError(undefined);
    try {
      await uploadAssets(projectId, files);
      await mutate();
    } catch (e) {
      setError(e);
    } finally {
      setUploading(false);
    }
  }

  const media = (assets ?? []).filter((a) => a.type === "IMAGE" || a.type === "VIDEO");
  const byId = new Map((assets ?? []).map((a) => [a.id, a]));
  const included = s.clips.filter((c) => c.include).length;

  return (
    <div className="flex flex-col gap-8">
      <Section title="Story source" description="Where the voiceover and on-screen text come from.">
        <div className="grid gap-3 md:grid-cols-3">
          <Choice name="inputMode" checked={s.inputMode === "details"} onSelect={() => s.set({ inputMode: "details" })} icon={<FileText className="size-4" />} title="From project details" description="AI writes the story from the project's facts." />
          <Choice name="inputMode" checked={s.inputMode === "text"} onSelect={() => s.set({ inputMode: "text" })} icon={<Clapperboard className="size-4" />} title="My script or story" description="Use your own words, as-is or as a brief." />
          <Choice name="inputMode" checked={s.inputMode === "clips"} onSelect={() => s.set({ inputMode: "clips" })} icon={<Film className="size-4" />} title="My clips" description="Your clips become the scenes, in order." />
        </div>

        {s.inputMode === "text" ? (
          <div className="flex flex-col gap-3 rounded-lg bg-slate-50 p-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium text-slate-700">Your script or story</span>
              <Textarea
                value={s.inputText}
                onChange={(e) => s.set({ inputText: e.target.value })}
                maxLength={MAX_TEXT}
                rows={7}
                placeholder="Wake up to sunrise over the hills. Aurum Heights, Baner: 3 & 4 BHK sky residences…"
              />
              <span className="text-right text-xs text-slate-500">{s.inputText.length}/{MAX_TEXT}</span>
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <Choice name="textMode" checked={s.textMode === "exact"} onSelect={() => s.set({ textMode: "exact" })} title="Exact words" description="Your text is the voiceover, only split into scenes." />
              <Choice name="textMode" checked={s.textMode === "adapt"} onSelect={() => s.set({ textMode: "adapt" })} title="Let AI adapt" description="Treated as a brief; AI rewrites it to fit the template." />
            </div>
          </div>
        ) : null}

        {s.inputMode === "clips" ? (
          <div className="flex flex-col gap-2 rounded-lg bg-slate-50 p-4">
            <p className="text-sm text-slate-600">
              {included} of {s.clips.length} clips used (max {MAX_CLIPS}). Trim each clip, set the order, and choose whether to keep its sound. Clips that keep their
              sound get captions from their transcript and no AI voiceover for that scene.
            </p>
            {isLoading ? (
              <Spinner />
            ) : s.clips.length ? (
              <ol className="flex flex-col gap-2">
                {s.clips.map((c, i) => {
                  const a = byId.get(c.assetId);
                  return a ? <ClipRow key={c.assetId} clip={c} asset={a} index={i} last={i === s.clips.length - 1} /> : null;
                })}
              </ol>
            ) : (
              <p className="text-sm text-slate-500">This project has no video clips yet. Upload some below.</p>
            )}
          </div>
        ) : null}
      </Section>

      <Section
        title="Photos and clips to use"
        description={s.mediaIds.length ? `${s.mediaIds.length} selected` : "None selected: all of the project's photos and clips can be used."}
        action={s.mediaIds.length ? <button type="button" onClick={() => s.set({ mediaIds: [] })} className="text-sm font-medium text-brand-700 hover:underline">Clear selection</button> : null}
      >
        <Dropzone accept={MEDIA_ACCEPT} multiple onFiles={upload} busy={uploading} label="Drop photos or clips here, or click to upload" hint="JPG, PNG, WebP, MP4, MOV or WebM · up to 100 MB each" />
        <ErrorText error={error} />
        {isLoading ? (
          <Spinner />
        ) : media.length ? (
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {media.map((a) => {
              const on = s.mediaIds.includes(a.id);
              return (
                <button
                  key={a.id}
                  type="button"
                  aria-pressed={on}
                  aria-label={`${a.type === "VIDEO" ? "Clip" : "Photo"} ${a.tags.join(", ")}`}
                  onClick={() => s.toggleMedia(a.id)}
                  className={cn("relative aspect-square overflow-hidden rounded-lg border-2 bg-slate-100", on ? "border-brand-500" : "border-transparent")}
                >
                  {a.type === "VIDEO" ? (
                    <video src={a.url} muted preload="metadata" className="size-full object-cover" />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={a.url} alt="" className="size-full object-cover" />
                  )}
                  {a.type === "VIDEO" ? (
                    <span className="absolute bottom-1 left-1 flex items-center gap-1 rounded bg-black/60 px-1 text-[10px] text-[#fff]">
                      <VideoIcon className="size-3" /> {fmtSec(a.durationSec)}
                    </span>
                  ) : null}
                  {on ? (
                    <span className="absolute right-1 top-1 flex size-5 items-center justify-center rounded-full bg-brand-600 text-white">
                      <Check className="size-3" />
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-slate-500">No photos or clips yet. Upload exterior, amenity and interior shots for the best results.</p>
        )}
      </Section>
    </div>
  );
}

function ClipRow({ clip, asset, index, last }: { clip: ClipItem; asset: Asset; index: number; last: boolean }) {
  const updateClip = useWizard((s) => s.updateClip);
  const moveClip = useWizard((s) => s.moveClip);
  const dur = asset.durationSec ?? undefined;
  const noAudio = asset.hasAudio === false;
  const invalid = clip.include && (clip.endSec <= clip.startSec || (dur != null && clip.endSec > dur + 0.05) || clip.endSec - clip.startSec > 30);
  const num = (v: string) => round(Math.max(0, Number(v) || 0));

  return (
    <li className={cn("flex flex-wrap items-start gap-3 rounded-lg border bg-white p-3", clip.include ? "border-slate-200" : "border-dashed border-slate-200 opacity-60", invalid && "border-red-300")}>
      <div className="flex flex-col gap-1">
        <button type="button" aria-label="Move clip up" disabled={index === 0} onClick={() => moveClip(clip.assetId, -1)} className="rounded p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30">
          <ArrowUp className="size-4" />
        </button>
        <button type="button" aria-label="Move clip down" disabled={last} onClick={() => moveClip(clip.assetId, 1)} className="rounded p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30">
          <ArrowDown className="size-4" />
        </button>
      </div>
      <video src={asset.url} muted preload="metadata" controls className="h-24 w-36 shrink-0 rounded bg-black object-contain" />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <label className="flex items-center gap-1.5 font-medium">
            <input type="checkbox" checked={clip.include} onChange={(e) => updateClip(clip.assetId, { include: e.target.checked })} />
            Clip {index + 1}
          </label>
          <span className="text-xs text-slate-500">{fmtSec(dur)} long{asset.tags.length ? ` · ${asset.tags.join(", ")}` : ""}</span>
          {asset.hasAudio ? <TranscriptBadge status={asset.transcriptStatus} /> : <Badge>No sound</Badge>}
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-xs text-slate-600">
            Start (s)
            <Input type="number" step={0.1} min={0} max={dur} value={clip.startSec} onChange={(e) => updateClip(clip.assetId, { startSec: Math.min(num(e.target.value), dur ?? Infinity) })} className="h-8 w-24" aria-label={`Clip ${index + 1} start`} />
          </label>
          <label className="flex flex-col gap-1 text-xs text-slate-600">
            End (s)
            <Input type="number" step={0.1} min={0} max={dur} value={clip.endSec} onChange={(e) => updateClip(clip.assetId, { endSec: Math.min(num(e.target.value), dur ?? Infinity) })} className="h-8 w-24" aria-label={`Clip ${index + 1} end`} />
          </label>
          <label className={cn("flex h-8 items-center gap-1.5 text-sm", noAudio && "text-slate-400")} title={noAudio ? "This clip has no sound" : undefined}>
            <input type="checkbox" disabled={noAudio} checked={clip.keepAudio && !noAudio} onChange={(e) => updateClip(clip.assetId, { keepAudio: e.target.checked })} />
            {clip.keepAudio && !noAudio ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />} Keep sound
          </label>
        </div>
        {invalid ? <p className="text-xs text-red-600">End must be after start, within the clip, and at most 30 s after start.</p> : null}
        {asset.transcriptStatus === "done" && asset.transcript?.text ? (
          <p className="line-clamp-2 rounded bg-slate-50 px-2 py-1 text-xs italic text-slate-600">“{asset.transcript.text}”</p>
        ) : null}
      </div>
    </li>
  );
}
