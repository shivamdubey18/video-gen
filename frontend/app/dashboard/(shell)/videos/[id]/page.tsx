"use client";
import { use, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useSWRConfig } from "swr";
import { Download, Film, ImagePlus, PencilLine, RefreshCw, Sparkles, Volume2, VolumeX } from "lucide-react";
import { api } from "@/lib/api/client";
import {
  BUSY_STATUSES,
  MUSIC_MOODS,
  VOICE_LABELS,
  useAssets,
  useBatch,
  useMusic,
  useOrg,
  usePreview,
  useTemplates,
  useVideo,
  type Asset,
  type BrandOverride,
  type VideoDetail,
  type VoiceOption,
} from "@/lib/data";
import { Button } from "@/components/ui/button";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/input";
import { ErrorText, Spinner } from "@/components/ui/misc";
import { VideoPreview } from "@/components/video-preview";
import { cn, formatDate } from "@/lib/utils";
import { formatDuration } from "@/components/assets-manager";

export default function VideoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { mutate: globalMutate } = useSWRConfig();
  const { data: video, mutate, isLoading } = useVideo(id);
  const { data: preview, mutate: refreshPreview } = usePreview(id);
  const { data: tracks } = useMusic();
  const autoTrack = tracks?.find((t) => t.url === preview?.musicUrl);
  const [busy, setBusy] = useState<"render" | "regen" | null>(null);
  const [error, setError] = useState<unknown>();
  const [notice, setNotice] = useState<string>();
  const { data: templates } = useTemplates();
  const { data: assets, mutate: refreshAssets } = useAssets(video?.projectId);
  const searchParams = useSearchParams();
  const batchId = video?.batchId ?? searchParams.get("batch");
  const [pickRecording, setPickRecording] = useState(false);

  if (isLoading || !video) return <Spinner />;
  const script = video.scripts[0];
  const working = BUSY_STATUSES.includes(video.status);
  const latestRender = video.renders[0];

  /** PATCH the video, then refresh it and its live preview. */
  async function patch(body: Record<string, unknown>) {
    setError(undefined);
    try {
      await api.patch(`/videos/${id}`, body);
      await Promise.all([mutate(), refreshPreview()]);
      return true;
    } catch (err) {
      setError(err);
      return false;
    }
  }

  // Audio recordings first, then clips that have sound.
  const recordings = [
    ...(assets ?? []).filter((a) => a.type === "AUDIO"),
    ...(assets ?? []).filter((a) => a.type === "VIDEO" && a.hasAudio),
  ];
  const showRecordingPicker = video.voice === "recording" || pickRecording;

  async function run(kind: "render" | "regen") {
    setBusy(kind);
    setError(undefined);
    try {
      if (kind === "render") await api.post(`/videos/${id}/renders`);
      else await api.post(`/videos/${id}/script/regenerate`, {});
      await mutate();
      await globalMutate("/auth/me");
    } catch (e) {
      setError(e);
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link href={`/dashboard/projects/${video.project.id}`} className="text-sm text-slate-500 hover:text-slate-900">{video.project.name}</Link>
          <h1 className="font-display text-2xl font-semibold">{script?.script.title ?? "New video"}</h1>
          <div className="mt-2 flex items-center gap-2">
            <StatusBadge status={video.status} />
            <Badge>{video.ratio}</Badge>
            <Badge>{video.language.toUpperCase()}</Badge>
            <Select
              aria-label="Template"
              value={video.templateId}
              disabled={working}
              onChange={async (e) => {
                setError(undefined);
                setNotice(undefined);
                try {
                  const updated = await api.patch<{ status: string }>(`/videos/${id}`, { templateId: e.target.value });
                  await mutate();
                  const name = templates?.find((t) => t.id === e.target.value)?.name;
                  setNotice(
                    updated.status === "SCRIPTING"
                      ? `Switched to ${name}. Writing a new script for it…`
                      : `Switched to ${name}. Scenes were fitted to its timing; use New script to rewrite the copy in its style.`,
                  );
                } catch (err) {
                  setError(err);
                }
              }}
              className="h-7 w-auto py-0 text-xs"
            >
              {templates?.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </Select>
            <Select
              aria-label="Music"
              value={video.musicMode === "track" && video.musicTrackId ? video.musicTrackId : video.musicMode}
              disabled={working}
              onChange={async (e) => {
                const value = e.target.value;
                setError(undefined);
                try {
                  await api.patch(`/videos/${id}`, value === "auto" || value === "none" ? { musicMode: value } : { musicMode: "track", musicTrackId: value });
                  await Promise.all([mutate(), refreshPreview()]);
                } catch (err) {
                  setError(err);
                }
              }}
              className="h-7 w-auto max-w-56 py-0 text-xs"
            >
              <option value="auto">{video.musicMode === "auto" && autoTrack ? `Music: Auto · ${autoTrack.title}` : "Music: Auto (matches mood)"}</option>
              <option value="none">No music</option>
              {MUSIC_MOODS.map((mood) => {
                const group = tracks?.filter((t) => t.mood === mood) ?? [];
                return group.length ? (
                  <optgroup key={mood} label={mood[0].toUpperCase() + mood.slice(1)}>
                    {group.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
                  </optgroup>
                ) : null;
              })}
            </Select>
            <Select
              aria-label="Voiceover"
              value={showRecordingPicker ? "recording" : video.voice}
              disabled={working}
              onChange={async (e) => {
                const voice = e.target.value as VoiceOption;
                if (voice === "recording") {
                  const narrationAssetId = video.narrationAssetId ?? recordings[0]?.id;
                  setPickRecording(true);
                  if (narrationAssetId) await patch({ voice, narrationAssetId });
                  return;
                }
                setPickRecording(false);
                await patch({ voice });
              }}
              className="h-7 w-auto py-0 text-xs"
            >
              {(Object.keys(VOICE_LABELS) as VoiceOption[]).map((v) => <option key={v} value={v}>{VOICE_LABELS[v]}</option>)}
            </Select>
            {showRecordingPicker ? (
              recordings.length ? (
                <Select
                  aria-label="Recording"
                  value={video.voice === "recording" ? (video.narrationAssetId ?? "") : ""}
                  disabled={working}
                  onChange={(e) => e.target.value && patch({ voice: "recording", narrationAssetId: e.target.value })}
                  className="h-7 w-auto max-w-56 py-0 text-xs"
                >
                  {video.voice !== "recording" ? <option value="">Pick a recording…</option> : null}
                  {recordings.map((a) => <option key={a.id} value={a.id}>{assetLabel(a)}</option>)}
                </Select>
              ) : (
                <Link href={`/dashboard/projects/${video.project.id}`} className="text-xs text-slate-500 underline hover:text-slate-900">
                  Upload a recording on the project's Media tab
                </Link>
              )
            ) : null}
            <label className="flex items-center gap-1.5 text-xs text-slate-700">
              <input
                type="checkbox"
                aria-label="Captions"
                checked={video.captions}
                disabled={working}
                onChange={(e) => patch({ captions: e.target.checked })}
                className="size-3.5 accent-slate-900"
              />
              Captions
            </label>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => run("regen")} loading={busy === "regen"} disabled={working}>
            <RefreshCw className="size-4" /> New script
          </Button>
          {script ? (
            <Link href={`/dashboard/videos/${id}/edit`}>
              <Button variant="secondary" disabled={working}><PencilLine className="size-4" /> Edit scenes</Button>
            </Link>
          ) : null}
          <Button onClick={() => run("render")} loading={busy === "render"} disabled={working || !script}>
            <Sparkles className="size-4" /> {video.outputUrl ? "Re-render" : "Render video"} · 1 credit
          </Button>
        </div>
      </div>

      {video.error ? <div className="mb-4"><ErrorText error={video.error} /></div> : null}
      <ErrorText error={error} />
      {notice ? <p className="mb-4 rounded-lg bg-brand-50 px-4 py-2.5 text-sm text-ink-900">{notice}</p> : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,380px)_1fr]">
        <Card className="overflow-hidden">
          {video.status === "READY" && video.outputUrl ? (
            <>
              <video key={video.outputUrl} src={video.outputUrl} controls className="w-full bg-black" />
              <div className="p-4">
                <a href={video.outputUrl} download>
                  <Button variant="secondary" className="w-full"><Download className="size-4" /> Download MP4</Button>
                </a>
              </div>
            </>
          ) : script && preview ? (
            <>
              <VideoPreview compositionId={video.template.compositionId} script={script.script} context={preview} />
              <p className="p-4 text-xs text-slate-500">
                {working ? "Live preview while your video is being prepared." : video.voice === "none" ? "Live preview with music. Render to get the final MP4." : video.voice === "recording" ? "Live preview with music and your recording." : "Live preview with music; voiceover is added in the final render."}
              </p>
            </>
          ) : (
            <Spinner label={video.status === "SCRIPTING" ? "Writing your story…" : "Loading preview…"} />
          )}
          {working && latestRender && video.status === "RENDERING" ? (
            <div className="px-4 pb-4">
              <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full bg-brand-500 transition-all" style={{ width: `${Math.round(latestRender.progress * 100)}%` }} />
              </div>
              <p className="mt-1 text-xs text-slate-500">Rendering {Math.round(latestRender.progress * 100)}%</p>
            </div>
          ) : null}
        </Card>

        <div className="flex flex-col gap-6">
          {batchId ? <OtherVersions batchId={batchId} currentId={id} assets={assets} /> : null}
          <InputSummary video={video} assets={assets} />
          <BrandingPanel
            video={video}
            assets={assets}
            disabled={working}
            onPatch={patch}
            onUploaded={() => refreshAssets()}
          />
          <Card>
            <CardHeader title="Storyboard" description={script ? `Version ${script.version} · ${script.source === "LLM" ? "AI written" : "edited"}` : undefined} />
            {script ? (
              <ol className="divide-y divide-slate-100">
                {script.script.scenes.map((s, i) => (
                  <li key={s.id} className="flex gap-4 px-5 py-3">
                    <span className="mt-0.5 w-6 shrink-0 text-sm text-slate-400">{i + 1}</span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{s.headline}</p>
                      {s.subline ? <p className="text-sm text-slate-600">{s.subline}</p> : null}
                      {s.bullets?.length ? <p className="text-xs text-slate-500">{s.bullets.join(" · ")}</p> : null}
                      {s.voiceover ? <p className="mt-1 text-xs italic text-slate-500">“{s.voiceover}”</p> : null}
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <Badge>{s.type}</Badge>
                      <span className="text-xs text-slate-400">{s.durationSec}s</span>
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <Spinner label="Writing your story…" />
            )}
          </Card>

          {video.renders.length ? (
            <Card>
              <CardHeader title="Renders" />
              <ul className="divide-y divide-slate-100 text-sm">
                {video.renders.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-4 px-5 py-3">
                    <span className="text-slate-600">Script v{r.scriptVersion} · {formatDate(r.createdAt)}</span>
                    <div className="flex items-center gap-3">
                      {r.outputUrl ? <a href={r.outputUrl} className="text-slate-500 underline hover:text-slate-900" target="_blank" rel="noreferrer">Open</a> : null}
                      <Badge tone={r.status === "DONE" ? "green" : r.status === "FAILED" ? "red" : "blue"}>
                        {r.status === "RUNNING" ? `${Math.round(r.progress * 100)}%` : r.status.toLowerCase()}
                      </Badge>
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
        </div>
      </div>
    </>
  );
}

function assetLabel(a: Asset) {
  const kind = a.type === "AUDIO" ? "Recording" : "Clip sound";
  const tags = a.tags.length ? ` · ${a.tags.join(", ")}` : "";
  return `${kind}${tags}${a.durationSec != null ? ` · ${formatDuration(a.durationSec)}` : ""}`;
}

const FONTS = [
  ["", "Brand kit font"],
  ["Inter, Helvetica, Arial, sans-serif", "Inter"],
  ["'Bebas Neue', Impact, sans-serif", "Bebas Neue"],
  ["'Cormorant Garamond', Georgia, serif", "Cormorant Garamond"],
  ["Georgia, 'Times New Roman', serif", "Georgia (serif)"],
  ["'Helvetica Neue', Arial, sans-serif", "Helvetica / Arial"],
  ["'Trebuchet MS', sans-serif", "Trebuchet MS"],
  ["Verdana, Geneva, sans-serif", "Verdana"],
] as const;

const COLOR_DEFAULTS = { primaryColor: "#0F172A", accentColor: "#C8A45D", textColor: "#FFFFFF" } as const;
type ColorKey = keyof typeof COLOR_DEFAULTS;

/** Brand kit vs. per-video overrides (colours, font, logo). */
function BrandingPanel({
  video,
  assets,
  disabled,
  onPatch,
  onUploaded,
}: {
  video: VideoDetail;
  assets?: Asset[];
  disabled: boolean;
  onPatch: (body: Record<string, unknown>) => Promise<boolean>;
  onUploaded: () => void;
}) {
  const { data: org } = useOrg();
  const kit = org?.brandKit;
  const custom = !!video.brandOverride;
  const [mode, setMode] = useState<"kit" | "custom">(custom ? "custom" : "kit");
  const [draft, setDraft] = useState<BrandOverride>(video.brandOverride ?? {});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<unknown>();
  const fileRef = useRef<HTMLInputElement>(null);

  // Keep the form in step with the saved override (e.g. after a reset elsewhere).
  const savedKey = JSON.stringify(video.brandOverride ?? null);
  useEffect(() => {
    setDraft(video.brandOverride ?? {});
    setMode(video.brandOverride ? "custom" : "kit");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedKey]);

  const logos = (assets ?? []).filter((a) => a.type === "LOGO" || a.type === "IMAGE");
  const logoUrl = logos.find((a) => a.id === draft.logoAssetId)?.url;
  const colorOf = (k: ColorKey) => draft[k] ?? kit?.[k] ?? COLOR_DEFAULTS[k];
  const dirty = JSON.stringify(clean(draft)) !== JSON.stringify(clean(video.brandOverride ?? {}));

  async function resetToKit() {
    setMode("kit");
    if (!custom) return;
    setSaving(true);
    await onPatch({ brandOverride: null });
    setSaving(false);
  }

  async function save() {
    const body = clean(draft);
    const bad = (["primaryColor", "accentColor", "textColor"] as const).find((k) => body[k] && !/^#[0-9a-fA-F]{6}$/.test(body[k]!));
    if (bad) return setError(new Error("Use #RRGGBB colours"));
    setError(undefined);
    setSaving(true);
    await onPatch({ brandOverride: body });
    setSaving(false);
  }

  async function uploadLogo(file?: File) {
    if (!file) return;
    const form = new FormData();
    form.append("files", file);
    form.append("type", "LOGO");
    form.append("tags", "logo");
    setUploading(true);
    setError(undefined);
    try {
      const [asset] = await api.upload<Asset[]>(`/projects/${video.projectId}/assets`, form);
      setDraft((d) => ({ ...d, logoAssetId: asset.id }));
      onUploaded();
    } catch (e) {
      setError(e);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <Card>
      <CardHeader title="Branding" description={custom ? "Custom colours, font or logo for this video." : "Uses your organisation's brand kit."} />
      <div className="flex flex-col gap-4 p-5">
        <div className="inline-flex w-fit rounded-lg border border-slate-200 p-0.5 text-sm" role="radiogroup" aria-label="Branding source">
          {(["kit", "custom"] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={mode === m}
              disabled={disabled || saving}
              onClick={() => (m === "kit" ? resetToKit() : setMode("custom"))}
              className={cn("rounded-md px-3 py-1", mode === m ? "bg-ink-900 text-white" : "text-slate-600 hover:bg-slate-50")}
            >
              {m === "kit" ? "Brand kit" : "Custom for this video"}
            </button>
          ))}
        </div>
        {mode === "custom" ? (
          <>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))] gap-3">
              {([["primaryColor", "Primary"], ["accentColor", "Accent"], ["textColor", "Text"]] as const).map(([k, label]) => (
                <Field key={k} label={label}>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      aria-label={`${label} colour`}
                      value={colorOf(k)}
                      onChange={(e) => setDraft({ ...draft, [k]: e.target.value.toUpperCase() })}
                      className="h-9 w-10 shrink-0 cursor-pointer rounded border border-slate-300"
                    />
                    <Input value={draft[k] ?? ""} placeholder={kit?.[k] ?? COLOR_DEFAULTS[k]} onChange={(e) => setDraft({ ...draft, [k]: e.target.value })} className="h-9" />
                  </div>
                </Field>
              ))}
            </div>
            <Field label="Font">
              <Select aria-label="Font" value={draft.fontFamily ?? ""} onChange={(e) => setDraft({ ...draft, fontFamily: e.target.value || undefined })}>
                {FONTS.map(([v, l]) => <option key={l} value={v} style={v ? { fontFamily: v } : undefined}>{l}</option>)}
                {draft.fontFamily && !FONTS.some(([v]) => v === draft.fontFamily) ? <option value={draft.fontFamily}>{draft.fontFamily}</option> : null}
              </Select>
            </Field>
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-medium text-slate-700">Logo</span>
              <div className="flex flex-wrap items-center gap-2">
                <Select aria-label="Logo" value={draft.logoAssetId ?? ""} onChange={(e) => setDraft({ ...draft, logoAssetId: e.target.value || undefined })} className="w-auto max-w-64">
                  <option value="">Brand kit logo</option>
                  {logos.map((a) => <option key={a.id} value={a.id}>{a.type === "LOGO" ? "Logo" : "Image"} · {a.tags.join(", ") || a.id.slice(-6)}</option>)}
                </Select>
                <input ref={fileRef} type="file" accept="image/png,image/webp,image/jpeg" hidden onChange={(e) => uploadLogo(e.target.files?.[0])} />
                <Button variant="secondary" size="sm" onClick={() => fileRef.current?.click()} loading={uploading}>
                  <ImagePlus className="size-4" /> Upload logo
                </Button>
                {logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={logoUrl} alt="Selected logo" className="h-8 max-w-24 rounded border border-slate-200 object-contain" />
                ) : null}
              </div>
            </div>
            <div
              className="flex items-center justify-between rounded-lg px-4 py-3 text-sm"
              style={{ background: colorOf("primaryColor"), color: colorOf("textColor"), fontFamily: draft.fontFamily || kit?.fontFamily }}
            >
              <span className="font-semibold">Live the resort life</span>
              <span className="rounded px-2 py-0.5 text-xs" style={{ background: colorOf("accentColor") }}>Book a visit</span>
            </div>
            <ErrorText error={error} />
            <div className="flex gap-2">
              <Button size="sm" onClick={save} loading={saving} disabled={disabled || (!dirty && custom)}>
                Apply to this video
              </Button>
              {dirty ? <Button size="sm" variant="ghost" onClick={() => setDraft(video.brandOverride ?? {})}>Discard</Button> : null}
            </div>
          </>
        ) : null}
      </div>
    </Card>
  );
}

/** Drops empty fields so they fall back to the brand kit. */
function clean(o: BrandOverride): BrandOverride {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => typeof v === "string" && v.trim() !== "")) as BrandOverride;
}

/** What the story was built from. */
function InputSummary({ video, assets }: { video: VideoDetail; assets?: Asset[] }) {
  const byId = useMemo(() => new Map((assets ?? []).map((a) => [a.id, a])), [assets]);
  const mode = video.inputMode ?? "details";
  const source =
    mode === "text" ? `Your own text · ${video.textMode === "exact" ? "used exactly" : "adapted by AI"}` : mode === "clips" ? "Your clips, in order" : "Project details";
  const media = video.mediaIds ?? [];
  return (
    <Card>
      <CardHeader title="Input" description={source} />
      <div className="flex flex-col gap-3 p-5 text-sm">
        {mode === "text" && video.inputText ? (
          <p className="max-h-40 overflow-y-auto whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-slate-700">{video.inputText}</p>
        ) : null}
        {video.clipPlan?.length ? (
          <ol className="flex flex-col gap-2">
            {video.clipPlan.map((c, i) => {
              const a = byId.get(c.assetId);
              return (
                <li key={`${c.assetId}-${i}`} className="flex items-center gap-3">
                  <span className="w-5 text-xs text-slate-400">{i + 1}</span>
                  <div className="h-10 w-8 shrink-0 overflow-hidden rounded bg-slate-100">
                    {a ? <video src={a.url} muted preload="metadata" className="size-full object-cover" /> : null}
                  </div>
                  <span className="min-w-0 flex-1 truncate text-slate-700">{a?.tags.join(", ") || "Clip"}</span>
                  <span className="text-xs text-slate-500">{trim(c.startSec)}–{trim(c.endSec)} · {(c.endSec - c.startSec).toFixed(1)}s</span>
                  {c.keepAudio ? (
                    <Badge tone="blue"><Volume2 className="size-3" /> Sound on</Badge>
                  ) : (
                    <Badge><VolumeX className="size-3" /> Muted</Badge>
                  )}
                </li>
              );
            })}
          </ol>
        ) : null}
        <p className="text-xs text-slate-500">
          {media.length ? `${media.length} selected photo${media.length === 1 ? "" : "s"}/clip${media.length === 1 ? "" : "s"}` : "All project media"}
          {" · "}
          {video.captions ? "Captions on" : "Captions off"}
          {video.voice === "recording" ? " · Own recording" : ""}
          {video.prompt ? ` · Brief: ${video.prompt}` : ""}
        </p>
      </div>
    </Card>
  );
}

/** 4.5 -> "0:04.5" */
const trim = (sec: number) => `${Math.floor(sec / 60)}:${(sec % 60).toFixed(1).padStart(4, "0")}`;

/** Sibling videos made from the same inputs with other templates. */
function OtherVersions({ batchId, currentId, assets }: { batchId: string; currentId: string; assets?: Asset[] }) {
  const { data: videos } = useBatch(batchId);
  if (!videos || videos.length < 2) return null;
  const thumbFor = (ids: string[]) => {
    const images = (assets ?? []).filter((a) => a.type === "IMAGE");
    return (images.find((a) => ids.includes(a.id)) ?? images[0])?.url;
  };
  return (
    <Card>
      <CardHeader title="Other versions" description="Same story in other templates. Compare and render the one you like." />
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-3 p-4">
        {videos.map((v) => {
          const current = v.id === currentId;
          const thumb = thumbFor(v.mediaIds ?? []);
          return (
            <li key={v.id}>
              <Link
                href={`/dashboard/videos/${v.id}?batch=${batchId}`}
                aria-current={current ? "page" : undefined}
                className={cn("block overflow-hidden rounded-lg border", current ? "border-ink-900 ring-2 ring-ink-900/20" : "border-slate-200 hover:border-slate-400")}
              >
                <div className="relative aspect-[9/16] max-h-40 w-full bg-slate-100">
                  {v.status === "READY" && v.outputUrl ? (
                    <video src={v.outputUrl} muted preload="metadata" className="size-full object-cover" />
                  ) : thumb ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={thumb} alt="" className="size-full object-cover" />
                  ) : (
                    <Film className="absolute inset-0 m-auto size-6 text-slate-400" />
                  )}
                </div>
                <div className="flex flex-col gap-1 p-2">
                  <span className="truncate text-xs font-medium">{v.template?.name ?? "Template"}{current ? " (this)" : ""}</span>
                  <StatusBadge status={v.status} />
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
