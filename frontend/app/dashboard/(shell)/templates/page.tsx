"use client";
import { useSampleMedia, useTemplates } from "@/lib/data";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { PageHeader, Spinner } from "@/components/ui/misc";
import { TemplatePreview } from "@/components/template-preview";

export default function TemplatesPage() {
  const { data, isLoading } = useTemplates();
  const media = useSampleMedia();
  return (
    <>
      <PageHeader
        title="Templates"
        description="Each template is a fixed visual style with its own pacing and copywriting voice. Hover a preview to play it."
      />
      {isLoading ? (
        <Spinner />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {data?.map((t) => (
            <Card key={t.id} className="overflow-hidden">
              <div className="bg-ink-900">
                {t.previewUrl ? (
                  <video src={t.previewUrl} muted loop autoPlay className="aspect-[9/16] w-full object-cover" />
                ) : (
                  <TemplatePreview compositionId={t.compositionId} media={media} />
                )}
              </div>
              <div className="p-5">
                <p className="font-semibold">{t.name}</p>
                <p className="mt-1 text-sm text-slate-500">{t.description}</p>
                <div className="mt-3 flex gap-1.5">{t.ratios.map((r) => <Badge key={r}>{r}</Badge>)}</div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
