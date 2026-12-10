"use client";
import { useEffect, useMemo } from "react";
import { Check } from "lucide-react";
import { useAssets, useTemplates } from "@/lib/data";
import type { Ratio } from "@/lib/data/types";
import { Badge } from "@/components/ui/badge";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { Spinner } from "@/components/ui/misc";
import { TemplatePreview } from "@/components/template-preview";
import { cn } from "@/lib/utils";
import { LANGUAGES, RATIO_LABELS, Section } from "./shared";
import { MAX_TEMPLATES, commonRatios, useWizard } from "./store";

export function StepStyle() {
  const { data: templates, isLoading } = useTemplates();
  const s = useWizard();
  const { data: assets } = useAssets(s.projectId ?? undefined);
  const media = useMemo(
    () => (assets ?? []).filter((a) => a.type === "IMAGE").slice(0, 6).map((a) => ({ url: a.url, type: "image" as const })),
    [assets],
  );
  const ratios = commonRatios(templates, s.templateIds);
  const set = s.set;

  // Keep the format valid for the current template selection.
  useEffect(() => {
    if (ratios.length && !ratios.includes(s.ratio)) set({ ratio: ratios[0] });
  }, [ratios, s.ratio, set]);

  const n = s.templateIds.length;

  return (
    <div className="flex flex-col gap-8">
      <Section
        title="Templates"
        description={`Pick up to ${MAX_TEMPLATES}. Each template makes its own video from the same inputs, so you can compare them.`}
        action={<Badge tone={n ? "amber" : "gray"}>{n ? `${n} video${n > 1 ? "s" : ""} will be created` : "None selected"}</Badge>}
      >
        {isLoading ? (
          <Spinner />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {templates?.map((t) => {
              const on = s.templateIds.includes(t.id);
              const full = !on && n >= MAX_TEMPLATES;
              return (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={on}
                  disabled={full}
                  onClick={() => s.toggleTemplate(t.id)}
                  className={cn(
                    "relative flex flex-col overflow-hidden rounded-lg border-2 bg-white text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50",
                    on ? "border-brand-500" : "border-slate-200 hover:border-slate-300",
                  )}
                >
                  <div className="mx-auto w-full max-w-[180px] p-2">
                    <TemplatePreview compositionId={t.compositionId} media={media} ratio={(t.ratios.includes(s.ratio) ? s.ratio : t.ratios[0]) as Ratio} className="overflow-hidden rounded" />
                  </div>
                  <div className="border-t border-slate-100 p-3">
                    <p className="font-medium text-slate-900">{t.name}</p>
                    <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">{t.description}</p>
                    <div className="mt-2 flex gap-1">{t.ratios.map((r) => <Badge key={r}>{r}</Badge>)}</div>
                  </div>
                  {on ? (
                    <span className="absolute right-2 top-2 flex size-6 items-center justify-center rounded-full bg-brand-600 text-white">
                      <Check className="size-4" />
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        )}
      </Section>

      <Section title="Format and voice of the story">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Format" hint={n > 1 ? "Only formats every selected template supports" : undefined}>
            <Select value={s.ratio} onChange={(e) => set({ ratio: e.target.value })} disabled={!ratios.length}>
              {ratios.map((r) => <option key={r} value={r}>{RATIO_LABELS[r] ?? r}</option>)}
            </Select>
          </Field>
          <Field label="Language">
            <Select value={s.language} onChange={(e) => set({ language: e.target.value })}>
              {LANGUAGES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </Select>
          </Field>
          <Field label="Tone" hint="Optional, e.g. luxurious, family-friendly, urgent">
            <Input value={s.tone} onChange={(e) => set({ tone: e.target.value })} maxLength={80} placeholder="aspirational, trustworthy" />
          </Field>
        </div>
        <Field label="Extra instructions" hint="Optional: anything the story should focus on">
          <Textarea value={s.prompt} onChange={(e) => set({ prompt: e.target.value })} maxLength={1000} placeholder="Focus on the sky lounge and the launch offer" />
        </Field>
      </Section>
    </div>
  );
}
