"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { PlayerRef } from "@remotion/player";
import { ChevronDown, ChevronUp, Trash2 } from "lucide-react";
import { FPS, ScriptSchema, TRANSITION_FRAMES } from "@propreel/renderer/schema";
import { api } from "@/lib/api/client";
import { BUSY_STATUSES, usePreview, useVideo, type ScriptScene, type ScriptVersion } from "@/lib/data";
import { useEditor } from "@/lib/store/editor";
import { Badge } from "@/components/ui/badge";
import { Field, Input, Textarea } from "@/components/ui/input";
import { ErrorText, Spinner } from "@/components/ui/misc";
import { VideoPreview } from "@/components/video-preview";
import { cn, fromList, toList } from "@/lib/utils";
import { EditorToolbar } from "./editor-toolbar";

export function EditorClient({ videoId }: { videoId: string }) {
  const router = useRouter();
  const { data: video } = useVideo(videoId);
  const { data: preview } = usePreview(videoId);
  const { script, selectedId, load, select, dirty, markSaved } = useEditor();
  const playerRef = useRef<PlayerRef>(null);
  const [saving, setSaving] = useState(false);
  const [rendering, setRendering] = useState(false);
  const [error, setError] = useState<unknown>();

  const latest = video?.scripts[0];
  // Load the latest saved version once per version (don't clobber local edits on SWR refresh).
  const loadedVersion = useRef<number | null>(null);
  useEffect(() => {
    if (latest && loadedVersion.current !== latest.version) {
      loadedVersion.current = latest.version;
      load(latest.script, latest.version);
    }
  }, [latest, load]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (useEditor.getState().dirty) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  const sceneStarts = useMemo(() => {
    let cursor = 0;
    return (script?.scenes ?? []).map((s) => {
      const start = cursor;
      cursor += Math.round(s.durationSec * FPS) - TRANSITION_FRAMES;
      return start;
    });
  }, [script]);

  async function save(): Promise<boolean> {
    if (!script) return false;
    const parsed = ScriptSchema.safeParse(script);
    if (!parsed.success) {
      setError(new Error(parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")));
      return false;
    }
    setSaving(true);
    setError(undefined);
    try {
      const saved = await api.put<ScriptVersion>(`/videos/${videoId}/script`, parsed.data);
      loadedVersion.current = saved.version;
      load(saved.script, saved.version);
      markSaved(saved.version);
      return true;
    } catch (e) {
      setError(e);
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function render() {
    if (dirty && !(await save())) return;
    setRendering(true);
    try {
      await api.post(`/videos/${videoId}/renders`);
      router.push(`/dashboard/videos/${videoId}`);
    } catch (e) {
      setError(e);
      setRendering(false);
    }
  }

  if (!video || !preview || !script) return <Spinner label="Loading editor…" />;
  if (BUSY_STATUSES.includes(video.status) && !dirty) {
    return <Spinner label={`This video is busy (${video.status.toLowerCase()}). The editor opens when it's done.`} />;
  }

  const selected = script.scenes.find((s) => s.id === selectedId) ?? script.scenes[0];
  const portrait = preview.ratio === "9:16";

  return (
    <div className="flex h-screen flex-col bg-slate-50">
      <EditorToolbar videoId={videoId} saving={saving} rendering={rendering} onSave={save} onRender={render} />
      {error ? <div className="px-4 pt-3"><ErrorText error={error} /></div> : null}
      <div className="flex min-h-0 flex-1">
        <SceneList
          onSelect={(id, i) => {
            select(id);
            playerRef.current?.seekTo(sceneStarts[i] + 10);
          }}
        />
        <section className="min-w-0 flex-1 overflow-y-auto p-6">
          {selected ? <SceneEditor key={selected.id} scene={selected} assets={preview.assets} /> : <p className="text-sm text-slate-500">No scenes.</p>}
        </section>
        <aside className={cn("hidden shrink-0 border-l border-slate-200 bg-white p-4 lg:block", portrait ? "w-[340px]" : "w-[520px]")}>
          <VideoPreview ref={playerRef} compositionId={video.template.compositionId} script={script} context={preview} className="overflow-hidden rounded-lg" />
          <p className="mt-3 text-xs text-slate-500">
            Preview updates as you type, with your music. Voiceover is added in the final render.
          </p>
        </aside>
      </div>
    </div>
  );
}

function SceneList({ onSelect }: { onSelect: (id: string, index: number) => void }) {
  const { script, selectedId, moveScene, removeScene } = useEditor();
  if (!script) return null;
  const total = script.scenes.reduce((a, s) => a + s.durationSec, 0);
  return (
    <nav className="w-64 shrink-0 overflow-y-auto border-r border-slate-200 bg-white">
      <p className="px-4 pb-2 pt-4 text-xs font-medium uppercase tracking-wide text-slate-500">
        Scenes · {Math.round(total)}s
      </p>
      <ol>
        {script.scenes.map((s, i) => (
          <li key={s.id} className={cn("group border-l-2", s.id === selectedId ? "border-ink-900 bg-slate-50" : "border-transparent")}>
            <div className="flex items-start gap-2 px-3 py-2.5">
              <button className="min-w-0 flex-1 text-left" onClick={() => onSelect(s.id, i)}>
                <span className="flex items-center gap-2">
                  <span className="text-xs text-slate-400">{i + 1}</span>
                  <Badge>{s.type}</Badge>
                  <span className="text-xs text-slate-400">{s.durationSec}s</span>
                </span>
                <span className="mt-1 block truncate text-sm">{s.headline}</span>
              </button>
              <div className="flex flex-col opacity-0 group-hover:opacity-100">
                <button aria-label="Move up" onClick={() => moveScene(s.id, -1)} className="text-slate-400 hover:text-slate-800"><ChevronUp className="size-4" /></button>
                <button aria-label="Move down" onClick={() => moveScene(s.id, 1)} className="text-slate-400 hover:text-slate-800"><ChevronDown className="size-4" /></button>
                <button aria-label="Delete scene" onClick={() => removeScene(s.id)} className="text-slate-400 hover:text-red-600"><Trash2 className="size-4" /></button>
              </div>
            </div>
          </li>
        ))}
      </ol>
    </nav>
  );
}

function SceneEditor({ scene, assets }: { scene: ScriptScene; assets: Record<string, { url: string; type: "image" | "video" }> }) {
  const updateScene = useEditor((s) => s.updateScene);
  const update = (patch: Partial<ScriptScene>) => updateScene(scene.id, patch);
  const [bulletsText, setBulletsText] = useState(fromList(scene.bullets));
  const words = scene.voiceover.trim() ? scene.voiceover.trim().split(/\s+/).length : 0;
  const speakSec = words / 2.5;

  const toggleMedia = (id: string) => {
    const has = scene.mediaIds.includes(id);
    if (!has && scene.mediaIds.length >= 3) return;
    update({ mediaIds: has ? scene.mediaIds.filter((m) => m !== id) : [...scene.mediaIds, id] });
  };

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-5">
      <div className="flex items-center gap-2">
        <Badge tone="amber">{scene.type}</Badge>
      </div>
      <Field label="Headline" hint={`${scene.headline.length}/60`}>
        <Input value={scene.headline} maxLength={60} onChange={(e) => update({ headline: e.target.value })} />
      </Field>
      <Field label="Subline" hint={`${scene.subline?.length ?? 0}/90 · optional`}>
        <Input value={scene.subline ?? ""} maxLength={90} onChange={(e) => update({ subline: e.target.value || undefined })} />
      </Field>
      <Field label="Bullets" hint="One per line · up to 4 · 40 characters each">
        <Textarea
          value={bulletsText}
          onChange={(e) => {
            setBulletsText(e.target.value);
            const list = toList(e.target.value).slice(0, 4).map((b) => b.slice(0, 40));
            update({ bullets: list.length ? list : undefined });
          }}
        />
      </Field>
      <Field
        label="Voiceover"
        hint={`${words} words ≈ ${speakSec.toFixed(1)}s of speech${speakSec > scene.durationSec ? " · longer than the scene" : ""}`}
        error={speakSec > scene.durationSec + 1 ? "Too long for this scene. Shorten it or increase the duration." : undefined}
      >
        <Textarea value={scene.voiceover} maxLength={240} onChange={(e) => update({ voiceover: e.target.value })} />
      </Field>
      <Field label={`Duration: ${scene.durationSec}s`}>
        <input type="range" min={3} max={12} step={0.5} value={scene.durationSec} onChange={(e) => update({ durationSec: Number(e.target.value) })} />
      </Field>
      <div>
        <p className="mb-2 text-sm font-medium text-slate-700">Media <span className="font-normal text-slate-500">· pick up to 3, shown in order</span></p>
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
          {Object.entries(assets).map(([id, a]) => {
            const idx = scene.mediaIds.indexOf(id);
            return (
              <button
                key={id}
                onClick={() => toggleMedia(id)}
                aria-pressed={idx >= 0}
                className={cn("relative aspect-square overflow-hidden rounded-md border-2", idx >= 0 ? "border-brand-500" : "border-transparent opacity-70 hover:opacity-100")}
              >
                {a.type === "video" ? (
                  <video src={a.url} muted className="size-full object-cover" />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={a.url} alt="" className="size-full object-cover" />
                )}
                {idx >= 0 ? <span className="absolute right-1 top-1 flex size-5 items-center justify-center rounded-full bg-brand-500 text-xs font-semibold text-white">{idx + 1}</span> : null}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
