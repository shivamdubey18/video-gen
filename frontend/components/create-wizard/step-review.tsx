"use client";
import type { ReactNode } from "react";
import { Pencil } from "lucide-react";
import { useAssets, useMusic, useOrg, useProjects, useTemplates, VOICE_LABELS } from "@/lib/data";
import { cn } from "@/lib/utils";
import { RATIO_LABELS, fmtSec, fontLabel, languageLabel } from "./shared";
import { effectiveBrand } from "./step-branding";
import { useWizard, type StepIndex } from "./store";

export function StepReview() {
  const s = useWizard();
  const { data: projects } = useProjects();
  const { data: assets } = useAssets(s.projectId ?? undefined);
  const { data: templates } = useTemplates();
  const { data: tracks } = useMusic();
  const { data: org } = useOrg();

  const project = projects?.find((p) => p.id === s.projectId);
  const byId = new Map((assets ?? []).map((a) => [a.id, a]));
  const media = (assets ?? []).filter((a) => a.type === "IMAGE" || a.type === "VIDEO");
  const chosen = (templates ?? []).filter((t) => s.templateIds.includes(t.id));
  const clips = s.clips.filter((c) => c.include);
  const narration = s.narrationAssetId ? byId.get(s.narrationAssetId) : undefined;
  const track = tracks?.find((t) => t.id === s.musicTrackId);
  const brand = effectiveBrand(org?.brandKit, s.brandMode, s.brand);
  const cost = s.templateIds.length;
  const credits = org?.credits;
  const short = s.autoRender && credits != null && credits < cost;

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 md:grid-cols-2">
        <Block title="Project" step={0}>
          <Row label="Project">{project ? `${project.name} · ${project.location}` : "…"}</Row>
        </Block>
        <Block title="Content" step={1}>
          <Row label="Story source">
            {s.inputMode === "details" ? "From project details" : s.inputMode === "text" ? `My script (${s.textMode === "exact" ? "exact words" : "AI adapts"})` : `My clips (${clips.length})`}
          </Row>
          {s.inputMode === "text" ? <p className="line-clamp-3 rounded bg-slate-50 px-2 py-1 text-xs italic text-slate-600">{s.inputText}</p> : null}
          {s.inputMode === "clips" ? (
            <ol className="list-decimal pl-5 text-xs text-slate-600">
              {clips.map((c) => (
                <li key={c.assetId}>
                  {byId.get(c.assetId)?.tags.join(", ") || "Clip"}: {c.startSec}s – {c.endSec}s ({(c.endSec - c.startSec).toFixed(1)}s), {c.keepAudio ? "keeps sound" : "muted"}
                </li>
              ))}
            </ol>
          ) : null}
          <Row label="Media">{s.mediaIds.length ? `${s.mediaIds.length} selected` : `All (${media.length} photos and clips)`}</Row>
        </Block>
        <Block title="Style" step={2}>
          <Row label="Templates">{chosen.map((t) => t.name).join(", ") || "—"}</Row>
          <Row label="Format">{RATIO_LABELS[s.ratio] ?? s.ratio}</Row>
          <Row label="Language">{languageLabel(s.language)}</Row>
          {s.tone ? <Row label="Tone">{s.tone}</Row> : null}
          {s.prompt ? <Row label="Instructions"><span className="line-clamp-2">{s.prompt}</span></Row> : null}
        </Block>
        <Block title="Audio" step={3}>
          <Row label="Voice">
            {VOICE_LABELS[s.voice]}
            {s.voice === "recording" && narration ? ` (${fmtSec(narration.durationSec)})` : ""}
          </Row>
          <Row label="Music">{s.musicMode === "auto" ? "Auto by mood" : s.musicMode === "none" ? "No music" : track ? `${track.title} (${track.mood})` : "Track"}</Row>
          <Row label="Captions">{s.captions ? "Word-by-word captions" : "Off"}</Row>
        </Block>
        <Block title="Branding" step={4}>
          <Row label="Branding">{s.brandMode === "kit" ? "Brand kit" : "Customized for this video"}</Row>
          <Row label="Colours">
            <span className="inline-flex gap-1 align-middle">
              {[brand.primaryColor, brand.accentColor, brand.textColor].map((c, i) => <span key={i} className="size-4 rounded border border-slate-300" style={{ background: c }} title={c} />)}
            </span>
          </Row>
          <Row label="Font">{fontLabel(brand.fontFamily)}</Row>
          <Row label="Logo">{s.brandMode === "custom" && s.brand.logoAssetId ? "Custom logo" : org?.brandKit.logoAssetId ? "Brand logo" : "None"}</Row>
        </Block>
      </div>

      <div className={cn("flex flex-col gap-3 rounded-lg border p-4", short ? "border-red-200 bg-red-50" : "border-slate-200 bg-slate-50")}>
        <p className="text-sm">
          <span className="font-semibold">{cost} video{cost === 1 ? "" : "s"}</span> will be created ({cost} template{cost === 1 ? "" : "s"}).
          Rendering costs 1 credit per video: <span className="font-semibold">{cost} credit{cost === 1 ? "" : "s"}</span> if you render all of them.
          You have <span className="font-semibold">{credits ?? "…"}</span> credits.
        </p>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" checked={s.autoRender} onChange={(e) => s.set({ autoRender: e.target.checked })} className="mt-0.5" />
          <span>
            Render right away <span className="text-slate-500">(uses {cost} credit{cost === 1 ? "" : "s"} as soon as the scripts are ready; otherwise you can review and edit each script first, at no cost)</span>
          </span>
        </label>
        {short ? <p className="text-sm text-red-700">You don&apos;t have enough credits to render all of them right away.</p> : null}
      </div>
    </div>
  );
}

function Block({ title, step, children }: { title: string; step: StepIndex; children: ReactNode }) {
  const goTo = useWizard((s) => s.goTo);
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-white p-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">{title}</h3>
        <button type="button" onClick={() => goTo(step)} className="flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline" aria-label={`Edit ${title}`}>
          <Pencil className="size-3" /> Edit
        </button>
      </div>
      {children}
    </div>
  );
}

const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex gap-3 text-sm">
    <span className="w-24 shrink-0 text-slate-500">{label}</span>
    <span className="min-w-0 text-slate-900">{children}</span>
  </div>
);
