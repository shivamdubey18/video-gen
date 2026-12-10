"use client";
import { useState } from "react";
import { Captions, Languages, Music2 } from "lucide-react";
import { TemplatePreview } from "@/components/template-preview";
import { cn } from "@/lib/utils";
import { LANDING_MEDIA, LANDING_TEMPLATES } from "./media";

/** A real PropReel template rendering live in a phone frame, with a switcher across the four templates. */
export function HeroDemo() {
  const [active, setActive] = useState<string>(LANDING_TEMPLATES[0].id);
  return (
    <div className="relative mx-auto w-full max-w-[22rem]">
      {/* Soft gold glow behind the device */}
      <div aria-hidden className="absolute -inset-10 -z-10 rounded-full bg-brand-500/25 blur-3xl" />

      <div className="relative rounded-[2.6rem] bg-[#0b0f1a] p-2.5 shadow-2xl shadow-black/30 ring-1 ring-black/10">
        <div aria-hidden className="absolute left-1/2 top-4 z-10 h-5 w-24 -translate-x-1/2 rounded-full bg-[#0b0f1a]" />
        <div className="overflow-hidden rounded-[2.1rem]">
          <TemplatePreview key={active} compositionId={active} media={LANDING_MEDIA} autoPlay />
        </div>
      </div>

      <FloatingChip className="-left-24 top-24 hidden xl:flex" icon={<Captions className="size-4" />} label="Captions synced to the voice" />
      <FloatingChip className="-right-28 top-1/2 hidden xl:flex" icon={<Languages className="size-4" />} label="Voiceover in 9 languages" />
      <FloatingChip className="-left-20 bottom-28 hidden xl:flex" icon={<Music2 className="size-4" />} label="Music that ducks under speech" />

      <div role="tablist" aria-label="Preview template" className="mt-6 flex flex-wrap justify-center gap-1.5">
        {LANDING_TEMPLATES.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={active === t.id}
            onClick={() => setActive(t.id)}
            className={cn(
              "rounded-full px-3 py-1 text-xs font-medium transition-colors",
              active === t.id ? "bg-ink-900 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:text-slate-900",
            )}
          >
            {t.name}
          </button>
        ))}
      </div>
    </div>
  );
}

function FloatingChip({ icon, label, className }: { icon: React.ReactNode; label: string; className?: string }) {
  return (
    <div
      className={cn(
        "absolute z-10 items-center gap-2 rounded-xl bg-white/90 px-3 py-2 text-xs font-medium text-slate-700 shadow-lg shadow-black/10 ring-1 ring-slate-200 backdrop-blur",
        className,
      )}
    >
      <span className="flex size-6 items-center justify-center rounded-lg bg-brand-50 text-brand-700">{icon}</span>
      {label}
    </div>
  );
}
