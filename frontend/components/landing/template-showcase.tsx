"use client";
import { TemplatePreview } from "@/components/template-preview";
import { LANDING_MEDIA, LANDING_TEMPLATES } from "./media";

/** The four templates, each playing the same sample story on hover. */
export function TemplateShowcase() {
  return (
    <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
      {LANDING_TEMPLATES.map((t) => (
        <figure key={t.id} className="group">
          <div className="overflow-hidden rounded-2xl bg-slate-100 ring-1 ring-slate-200 transition-shadow group-hover:shadow-xl group-hover:shadow-black/10">
            <TemplatePreview compositionId={t.id} media={LANDING_MEDIA} posterFrame={t.posterFrame} />
          </div>
          <figcaption className="mt-3">
            <div className="flex items-center gap-2">
              <span className="font-display text-lg font-semibold">{t.name}</span>
              <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-medium text-brand-700">{t.tag}</span>
            </div>
            <p className="mt-1 text-sm leading-relaxed text-slate-500">{t.blurb}</p>
          </figcaption>
        </figure>
      ))}
    </div>
  );
}
