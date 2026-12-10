"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, Sparkles } from "lucide-react";
import { ApiError, api } from "@/lib/api/client";
import { useAssets, useTemplates, type Video } from "@/lib/data";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { StepProject } from "./step-project";
import { StepContent } from "./step-content";
import { StepStyle } from "./step-style";
import { StepAudio } from "./step-audio";
import { StepBranding } from "./step-branding";
import { StepReview } from "./step-review";
import { STEPS, toInput, useWizard, validateStep, type StepIndex } from "./store";

type CreateResult = Video & { batchId: string | null; videos: Video[] };

const FIELD_LABELS: Record<string, string> = {
  templateIds: "Templates",
  inputText: "Script",
  clipPlan: "Clips",
  narrationAssetId: "Recording",
  musicTrackId: "Music",
  mediaIds: "Media",
  ratio: "Format",
  brandOverride: "Branding",
};

/** Turns an API validation error into readable lines. */
function errorLines(err: unknown): string[] {
  if (!(err instanceof Error)) return [String(err)];
  const lines = [err.message];
  if (err instanceof ApiError && err.details && typeof err.details === "object") {
    const d = err.details as { formErrors?: string[]; fieldErrors?: Record<string, string[] | undefined> };
    d.formErrors?.forEach((m) => lines.push(m));
    Object.entries(d.fieldErrors ?? {}).forEach(([k, msgs]) => msgs?.forEach((m) => lines.push(`${FIELD_LABELS[k] ?? k}: ${m}`)));
  }
  return lines;
}

export function CreateWizard({ initialProjectId }: { initialProjectId?: string }) {
  const router = useRouter();
  const s = useWizard();
  const { data: assets } = useAssets(s.projectId ?? undefined);
  const { data: templates } = useTemplates();
  const [ready, setReady] = useState(false);
  const [stepError, setError] = useState<{ step: number; message: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<unknown>();
  const { reset, syncClips } = s;

  // Fresh wizard on every visit.
  useEffect(() => {
    reset(initialProjectId);
    setReady(true);
  }, [initialProjectId, reset]);

  useEffect(() => {
    if (assets) syncClips(assets);
  }, [assets, syncClips]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [s.step]);

  const ctx = { assets, templates };
  const valid = (i: number) => validateStep(i as StepIndex, s, ctx) === null;
  const canJump = (i: number) => i <= s.maxStep && Array.from({ length: i }, (_, j) => j).every(valid);

  function next() {
    const err = validateStep(s.step, s, ctx);
    if (err) return setError({ step: s.step, message: err });
    s.goTo((s.step + 1) as StepIndex);
  }

  async function generate() {
    for (let i = 0; i < 5; i++) {
      const err = validateStep(i as StepIndex, s, ctx);
      if (err) {
        s.goTo(i as StepIndex);
        setError({ step: i, message: err });
        return;
      }
    }
    setSubmitting(true);
    setSubmitError(undefined);
    try {
      const res = await api.post<CreateResult>("/videos", toInput(s));
      const first = res.videos?.[0] ?? res;
      const many = (res.videos?.length ?? 1) > 1 && res.batchId;
      router.push(`/dashboard/videos/${first.id}${many ? `?batch=${res.batchId}` : ""}`);
    } catch (e) {
      setSubmitError(e);
      setSubmitting(false);
    }
  }

  if (!ready) return null;
  const last = s.step === STEPS.length - 1;

  return (
    <div className="flex flex-col gap-6">
      <nav aria-label="Steps">
        <ol className="flex flex-wrap items-center gap-2">
          {STEPS.map((label, i) => {
            const current = i === s.step;
            const done = i < s.step || (i <= s.maxStep && i !== s.step && valid(i));
            const clickable = !current && canJump(i);
            return (
              <li key={label} className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!clickable}
                  onClick={() => s.goTo(i as StepIndex)}
                  aria-current={current ? "step" : undefined}
                  className={cn(
                    "flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-medium transition-colors",
                    current ? "bg-ink-900 text-white" : clickable ? "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50" : "text-slate-400",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-5 items-center justify-center rounded-full text-xs",
                      current ? "bg-white text-ink-900" : done ? "bg-brand-500 text-white" : "bg-slate-200 text-slate-600",
                    )}
                  >
                    {done && !current ? <Check className="size-3" /> : i + 1}
                  </span>
                  {label}
                </button>
                {i < STEPS.length - 1 ? <span className="h-px w-4 bg-slate-300" /> : null}
              </li>
            );
          })}
        </ol>
      </nav>

      <Card className="p-5 sm:p-6">
        {s.step === 0 ? <StepProject /> : null}
        {s.step === 1 ? <StepContent /> : null}
        {s.step === 2 ? <StepStyle /> : null}
        {s.step === 3 ? <StepAudio /> : null}
        {s.step === 4 ? <StepBranding /> : null}
        {s.step === 5 ? <StepReview /> : null}
      </Card>

      {stepError?.step === s.step && !valid(s.step) ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{stepError.message}</p> : null}
      {submitError ? (
        <div role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {errorLines(submitError).map((l, i) => <p key={i} className={i === 0 ? "font-medium" : undefined}>{l}</p>)}
        </div>
      ) : null}

      <div className="flex items-center justify-between gap-3">
        <Button variant="secondary" onClick={() => s.goTo((s.step - 1) as StepIndex)} disabled={s.step === 0 || submitting}>
          <ArrowLeft className="size-4" /> Back
        </Button>
        <span className="text-sm text-slate-500">Step {s.step + 1} of {STEPS.length}</span>
        {last ? (
          <Button onClick={generate} loading={submitting}>
            <Sparkles className="size-4" /> Generate {s.templateIds.length > 1 ? `${s.templateIds.length} videos` : "video"}
          </Button>
        ) : (
          <Button onClick={next}>
            Next <ArrowRight className="size-4" />
          </Button>
        )}
      </div>
    </div>
  );
}
