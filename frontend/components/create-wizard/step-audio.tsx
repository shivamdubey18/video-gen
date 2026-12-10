"use client";
import { useEffect, useRef, useState } from "react";
import { Mic, Music2, Pause, Play, RotateCw, Upload } from "lucide-react";
import { api } from "@/lib/api/client";
import { MUSIC_MOODS, useAssets, useMusic, VOICE_LABELS, type MusicMood, type MusicTrack, type VoiceOption } from "@/lib/data";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import { ErrorText, Spinner } from "@/components/ui/misc";
import { cn } from "@/lib/utils";
import { Choice, Dropzone, Section, TranscriptBadge, fmtSec, uploadAssets } from "./shared";
import { useWizard } from "./store";

const AUDIO_ACCEPT = "audio/mpeg,audio/mp3,audio/mp4,audio/x-m4a,audio/aac,audio/wav,audio/x-wav,audio/ogg,audio/webm";
const MUSIC_ACCEPT = "audio/mpeg,audio/mp4,audio/x-m4a,audio/aac,audio/wav,audio/x-wav,audio/ogg";

const MOOD_LABEL: Record<MusicMood, string> = { luxury: "Luxury", upbeat: "Upbeat", calm: "Calm", family: "Family", corporate: "Corporate" };

const VOICE_HINTS: Record<VoiceOption, string> = {
  female: "AI narration in the chosen language.",
  male: "AI narration in the chosen language.",
  none: "Music and on-screen text only.",
  recording: "Upload your own voiceover; it plays across the video.",
};

export function StepAudio() {
  const s = useWizard();
  return (
    <div className="flex flex-col gap-8">
      <Section title="Voiceover">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {(Object.keys(VOICE_LABELS) as VoiceOption[]).map((v) => (
            <Choice key={v} name="voice" checked={s.voice === v} onSelect={() => s.set({ voice: v })} title={VOICE_LABELS[v]} description={VOICE_HINTS[v]} icon={v === "recording" ? <Mic className="size-4" /> : undefined} />
          ))}
        </div>
        {s.voice === "recording" ? <RecordingPicker /> : null}
      </Section>

      <MusicSection />

      <Section title="Captions">
        <label className="flex items-start gap-3 rounded-lg border border-slate-200 bg-white p-3 text-sm">
          <input type="checkbox" checked={s.captions} onChange={(e) => s.set({ captions: e.target.checked })} className="mt-0.5" />
          <span>
            <span className="block font-medium">Word-by-word captions</span>
            <span className="text-xs text-slate-500">Burned into the video, synced to the voiceover. Clips that keep their own sound are always captioned from their transcript.</span>
          </span>
        </label>
      </Section>
    </div>
  );
}

function RecordingPicker() {
  const projectId = useWizard((s) => s.projectId)!;
  const narrationAssetId = useWizard((s) => s.narrationAssetId);
  const language = useWizard((s) => s.language);
  const set = useWizard((s) => s.set);
  const { data: assets, mutate } = useAssets(projectId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const recordings = (assets ?? []).filter((a) => a.type === "AUDIO");

  async function upload(files: File[]) {
    setBusy(true);
    setError(undefined);
    try {
      const [asset] = await uploadAssets(projectId, files.slice(0, 1), { type: "AUDIO", tags: "voiceover", language });
      await mutate();
      if (asset) set({ narrationAssetId: asset.id });
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  async function retry(assetId: string) {
    setError(undefined);
    try {
      await api.post(`/projects/${projectId}/assets/${assetId}/transcribe`, { language });
      await mutate();
    } catch (e) {
      setError(e);
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-lg bg-slate-50 p-4">
      <Dropzone accept={AUDIO_ACCEPT} onFiles={upload} busy={busy} label="Upload your recording" hint="MP3, M4A, WAV or OGG. The video's scenes stretch to fit it; captions come from its transcript." />
      <ErrorText error={error} />
      {recordings.length ? (
        <ul className="flex flex-col gap-2" role="radiogroup" aria-label="Recording">
          {recordings.map((a) => (
            <li key={a.id}>
              <label className={cn("flex flex-wrap items-center gap-3 rounded-lg border bg-white p-3 text-sm", narrationAssetId === a.id ? "border-brand-500" : "border-slate-200")}>
                <input type="radio" name="narration" checked={narrationAssetId === a.id} onChange={() => set({ narrationAssetId: a.id })} />
                <span className="font-medium">{a.tags.join(", ") || "Recording"}</span>
                <span className="text-xs text-slate-500">{fmtSec(a.durationSec)}</span>
                <TranscriptBadge status={a.transcriptStatus} />
                {a.transcriptStatus === "failed" || a.transcriptStatus === "none" ? (
                  <button type="button" onClick={() => retry(a.id)} className="flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline">
                    <RotateCw className="size-3" /> Transcribe
                  </button>
                ) : null}
                <audio src={a.url} controls preload="none" className="ml-auto h-8" />
                {a.transcriptStatus === "done" && a.transcript?.text ? (
                  <p className="line-clamp-2 w-full text-xs italic text-slate-600">“{a.transcript.text}”</p>
                ) : null}
              </label>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-slate-500">No recordings in this project yet.</p>
      )}
    </div>
  );
}

function MusicSection() {
  const musicMode = useWizard((s) => s.musicMode);
  const musicTrackId = useWizard((s) => s.musicTrackId);
  const set = useWizard((s) => s.set);
  const { data: tracks, isLoading, mutate } = useMusic();
  const [showUpload, setShowUpload] = useState(false);
  const [playing, setPlaying] = useState<string>();
  const audio = useRef<HTMLAudioElement>(null);

  useEffect(() => () => audio.current?.pause(), []);

  function toggle(t: MusicTrack) {
    const el = audio.current;
    if (!el) return;
    if (playing === t.id) {
      el.pause();
      setPlaying(undefined);
      return;
    }
    el.src = t.url;
    el.play().catch(() => setPlaying(undefined));
    setPlaying(t.id);
  }

  return (
    <Section title="Music">
      <audio ref={audio} onEnded={() => setPlaying(undefined)} className="hidden" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Choice name="music" checked={musicMode === "auto"} onSelect={() => { set({ musicMode: "auto" }); setShowUpload(false); }} title="Auto by mood" description="A track matching the script's mood." />
        <Choice name="music" checked={musicMode === "track" && !showUpload} onSelect={() => { set({ musicMode: "track" }); setShowUpload(false); }} title="Pick from library" description="Choose a specific track." />
        <Choice name="music" checked={showUpload} onSelect={() => { set({ musicMode: "track" }); setShowUpload(true); }} title="Upload a track" description="Added to your music library." icon={<Upload className="size-4" />} />
        <Choice name="music" checked={musicMode === "none"} onSelect={() => { set({ musicMode: "none" }); setShowUpload(false); }} title="No music" description="Voice and clip sound only." />
      </div>

      {showUpload ? (
        <MusicUpload
          onDone={async (t) => {
            await mutate();
            set({ musicMode: "track", musicTrackId: t.id });
            setShowUpload(false);
          }}
        />
      ) : null}

      {musicMode === "track" && !showUpload ? (
        isLoading ? (
          <Spinner />
        ) : !tracks?.length ? (
          <p className="text-sm text-slate-500">No tracks in the library yet. Upload one.</p>
        ) : (
          <div className="flex flex-col gap-4 rounded-lg bg-slate-50 p-4" role="radiogroup" aria-label="Music track">
            {MUSIC_MOODS.map((mood) => {
              const list = tracks.filter((t) => t.mood === mood);
              if (!list.length) return null;
              return (
                <div key={mood}>
                  <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">{MOOD_LABEL[mood]}</p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {list.map((t) => (
                      <div key={t.id} className={cn("flex items-center gap-3 rounded-lg border bg-white px-3 py-2", musicTrackId === t.id ? "border-brand-500" : "border-slate-200")}>
                        <button
                          type="button"
                          onClick={() => toggle(t)}
                          aria-label={playing === t.id ? `Pause ${t.title}` : `Play ${t.title}`}
                          className="flex size-8 shrink-0 items-center justify-center rounded-full bg-ink-900 text-white hover:bg-slate-800"
                        >
                          {playing === t.id ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
                        </button>
                        <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-sm">
                          <input type="radio" name="track" checked={musicTrackId === t.id} onChange={() => set({ musicTrackId: t.id })} />
                          <span className="min-w-0 flex-1 truncate font-medium">{t.title}</span>
                          <span className="text-xs text-slate-500">{fmtSec(t.durationSec)}</span>
                          {t.orgId ? <Badge>Yours</Badge> : null}
                        </label>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : null}
    </Section>
  );
}

/** Reads the duration in the browser so MP3/M4A uploads get one without server-side decoding. */
function measureDuration(file: File): Promise<number | undefined> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const el = new Audio();
    const done = (v?: number) => {
      URL.revokeObjectURL(url);
      resolve(v && Number.isFinite(v) ? v : undefined);
    };
    el.preload = "metadata";
    el.onloadedmetadata = () => done(el.duration);
    el.onerror = () => done(undefined);
    el.src = url;
  });
}

function MusicUpload({ onDone }: { onDone: (t: MusicTrack) => void | Promise<void> }) {
  const [file, setFile] = useState<File>();
  const [title, setTitle] = useState("");
  const [mood, setMood] = useState<MusicMood>("luxury");
  const [rights, setRights] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<unknown>();

  async function submit() {
    if (!file || !rights || !title.trim()) return;
    const form = new FormData();
    form.append("file", file);
    form.append("title", title.trim());
    form.append("mood", mood);
    const duration = await measureDuration(file);
    if (duration) form.append("durationSec", duration.toFixed(2));
    setLoading(true);
    setError(undefined);
    try {
      const track = await api.upload<MusicTrack>("/music", form);
      await onDone(track);
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-lg bg-slate-50 p-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Audio file" hint="MP3, M4A, WAV or OGG, up to 25 MB">
          <Input
            type="file"
            accept={MUSIC_ACCEPT}
            onChange={(e) => {
              const next = e.target.files?.[0];
              setFile(next);
              if (next && !title) setTitle(next.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").slice(0, 80));
            }}
          />
        </Field>
        <Field label="Title">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} />
        </Field>
        <Field label="Mood">
          <Select value={mood} onChange={(e) => setMood(e.target.value as MusicMood)}>
            {MUSIC_MOODS.map((m) => <option key={m} value={m}>{MOOD_LABEL[m]}</option>)}
          </Select>
        </Field>
      </div>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" checked={rights} onChange={(e) => setRights(e.target.checked)} className="mt-0.5" />
        <span>I have the rights to use this track in commercial ads.</span>
      </label>
      <ErrorText error={error} />
      <div>
        <Button type="button" onClick={submit} loading={loading} disabled={!file || !rights || !title.trim()}>
          <Music2 className="size-4" /> Upload and use
        </Button>
      </div>
    </div>
  );
}
