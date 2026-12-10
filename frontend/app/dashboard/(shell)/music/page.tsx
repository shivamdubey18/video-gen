"use client";
import { useEffect, useRef, useState } from "react";
import { Pause, Play, Trash2, Upload } from "lucide-react";
import { api } from "@/lib/api/client";
import { MUSIC_MOODS, useMusic, type MusicMood, type MusicTrack } from "@/lib/data";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { EmptyState, ErrorText, PageHeader, Spinner } from "@/components/ui/misc";

const MOOD_LABEL: Record<MusicMood, string> = {
  luxury: "Luxury",
  upbeat: "Upbeat",
  calm: "Calm",
  family: "Family",
  corporate: "Corporate",
};

const fmt = (sec: number | null) => (sec ? `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, "0")}` : "");

export default function MusicPage() {
  const { data, isLoading, mutate } = useMusic();
  const [playing, setPlaying] = useState<string>();
  const [uploadOpen, setUploadOpen] = useState(false);
  const [error, setError] = useState<unknown>();
  const audio = useRef<HTMLAudioElement>(null);

  function toggle(track: MusicTrack) {
    const el = audio.current;
    if (!el) return;
    if (playing === track.id) {
      el.pause();
      setPlaying(undefined);
      return;
    }
    el.src = track.url;
    el.play().catch(() => setPlaying(undefined));
    setPlaying(track.id);
  }

  async function remove(track: MusicTrack) {
    if (!confirm(`Delete "${track.title}"? Videos using it will switch back to automatic music.`)) return;
    setError(undefined);
    try {
      if (playing === track.id) audio.current?.pause();
      await api.del(`/music/${track.id}`);
      await mutate();
    } catch (err) {
      setError(err);
    }
  }

  return (
    <>
      <PageHeader
        title="Music"
        description="Background tracks for your videos. With music on Auto, each video uses a track matching its script's mood; your own tracks are preferred over built-in ones."
        action={<Button onClick={() => setUploadOpen(true)}><Upload className="size-4" /> Upload track</Button>}
      />
      <audio ref={audio} onEnded={() => setPlaying(undefined)} className="hidden" />
      <ErrorText error={error} />
      {isLoading ? (
        <Spinner />
      ) : !data?.length ? (
        <EmptyState title="No music yet" description="Upload a track you have the rights to use." />
      ) : (
        <div className="flex flex-col gap-6">
          {MUSIC_MOODS.map((mood) => {
            const tracks = data.filter((t) => t.mood === mood);
            if (!tracks.length) return null;
            return (
              <section key={mood}>
                <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">{MOOD_LABEL[mood]}</h2>
                <Card className="divide-y divide-slate-100">
                  {tracks.map((t) => (
                    <div key={t.id} className="flex items-center gap-4 px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggle(t)}
                        aria-label={playing === t.id ? `Pause ${t.title}` : `Play ${t.title}`}
                        className="flex size-9 shrink-0 items-center justify-center rounded-full bg-ink-900 text-white hover:bg-ink-800"
                      >
                        {playing === t.id ? <Pause className="size-4" /> : <Play className="size-4" />}
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{t.title}</p>
                        <p className="truncate text-xs text-slate-500">
                          {[fmt(t.durationSec), t.bpm ? `${t.bpm} BPM` : "", t.credit].filter(Boolean).join(" · ")}
                        </p>
                      </div>
                      <Badge>{t.orgId ? "Yours" : "Built-in"}</Badge>
                      {t.orgId ? (
                        <button type="button" onClick={() => remove(t)} aria-label={`Delete ${t.title}`} className="text-slate-400 hover:text-red-600">
                          <Trash2 className="size-4" />
                        </button>
                      ) : (
                        <span className="w-4" />
                      )}
                    </div>
                  ))}
                </Card>
              </section>
            );
          })}
        </div>
      )}
      <UploadDialog open={uploadOpen} onClose={() => setUploadOpen(false)} onDone={() => mutate()} />
    </>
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

function UploadDialog({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const [file, setFile] = useState<File>();
  const [title, setTitle] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<unknown>();

  useEffect(() => {
    if (!open) {
      setFile(undefined);
      setTitle("");
      setError(undefined);
    }
  }, [open]);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!file) return;
    const f = new FormData(e.currentTarget);
    const form = new FormData();
    form.append("file", file);
    form.append("title", title.trim());
    form.append("mood", String(f.get("mood")));
    const bpm = String(f.get("bpm") ?? "").trim();
    if (bpm) form.append("bpm", bpm);
    const credit = String(f.get("credit") ?? "").trim();
    if (credit) form.append("credit", credit);
    const duration = await measureDuration(file);
    if (duration) form.append("durationSec", duration.toFixed(2));
    setLoading(true);
    setError(undefined);
    try {
      await api.upload("/music", form);
      onDone();
      onClose();
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Upload a music track">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label="Audio file" hint="MP3, M4A, WAV or OGG, up to 25 MB. At least 60 seconds works best; shorter tracks loop.">
          <Input
            type="file"
            accept="audio/mpeg,audio/mp4,audio/x-m4a,audio/aac,audio/wav,audio/x-wav,audio/ogg"
            required
            onChange={(e) => {
              const next = e.target.files?.[0];
              setFile(next);
              if (next && !title) setTitle(next.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").slice(0, 80));
            }}
          />
        </Field>
        <Field label="Title">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} required />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Mood">
            <Select name="mood" defaultValue="luxury">
              {MUSIC_MOODS.map((m) => <option key={m} value={m}>{MOOD_LABEL[m]}</option>)}
            </Select>
          </Field>
          <Field label="BPM" hint="Optional">
            <Input name="bpm" type="number" min={40} max={220} />
          </Field>
        </div>
        <Field label="Credit / licence" hint="Optional, e.g. where it's licensed from">
          <Input name="credit" maxLength={200} placeholder="Licensed from …" />
        </Field>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" required className="mt-0.5" />
          <span>I have the rights to use this track in commercial ads.</span>
        </label>
        <ErrorText error={error} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={loading} disabled={!file}>Upload</Button>
        </div>
      </form>
    </Modal>
  );
}
