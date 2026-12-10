"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { StepProject } from "./step-project";
import { StepMedia } from "./step-media";
import { StepBrand } from "./step-brand";

const STEPS = ["Project", "Photos", "Brand"] as const;

export function Wizard() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [projectId, setProjectId] = useState<string>();

  return (
    <>
      <h1 className="font-display text-3xl font-semibold">Let&apos;s make your first ad</h1>
      <p className="mt-1 text-slate-500">Three quick steps. You can change everything later.</p>
      <ol className="my-8 flex items-center gap-3">
        {STEPS.map((s, i) => (
          <li key={s} className="flex items-center gap-3">
            <span className={cn("flex size-7 items-center justify-center rounded-full text-sm font-medium", i < step ? "bg-emerald-500 text-white" : i === step ? "bg-ink-900 text-white" : "bg-slate-200 text-slate-500")}>
              {i < step ? <Check className="size-4" /> : i + 1}
            </span>
            <span className={cn("text-sm", i === step ? "font-medium" : "text-slate-500")}>{s}</span>
            {i < STEPS.length - 1 ? <span className="h-px w-8 bg-slate-300" /> : null}
          </li>
        ))}
      </ol>
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        {step === 0 ? (
          <StepProject onDone={(id) => { setProjectId(id); setStep(1); }} />
        ) : step === 1 && projectId ? (
          <StepMedia projectId={projectId} onDone={() => setStep(2)} />
        ) : (
          <StepBrand onDone={() => router.push(`/onboarding/done${projectId ? `?project=${projectId}` : ""}`)} />
        )}
      </div>
      <button onClick={() => router.push("/dashboard")} className="mt-4 text-sm text-slate-500 hover:text-slate-800">
        Skip for now
      </button>
    </>
  );
}
