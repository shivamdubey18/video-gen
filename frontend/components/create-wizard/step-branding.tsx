"use client";
import { useState } from "react";
import Link from "next/link";
import { useAssets, useOrg, type BrandKit, type BrandOverride } from "@/lib/data";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import { ErrorText } from "@/components/ui/misc";
import { Choice, Dropzone, FONTS, Section, fontLabel, uploadAssets } from "./shared";
import { HEX, useWizard } from "./store";

export const KIT_DEFAULTS = { primaryColor: "#0F172A", accentColor: "#C8A45D", textColor: "#FFFFFF", fontFamily: "Georgia, 'Times New Roman', serif" };

/** Brand kit merged with this video's overrides (when customising). */
export function effectiveBrand(kit: BrandKit | undefined, mode: "kit" | "custom", override: BrandOverride) {
  const base = { ...KIT_DEFAULTS, ...stripEmpty(kit ?? {}) };
  return mode === "custom" ? { ...base, ...stripEmpty(override) } : base;
}
const stripEmpty = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v != null && v !== "")) as Partial<T>;

/** Finds a logo's URL among the project's files (the brand logo may live in another project). */
export function useLogoUrl(logoAssetId?: string | null) {
  const projectId = useWizard((s) => s.projectId);
  const uploaded = useWizard((s) => s.logoUrl);
  const { data: assets } = useAssets(projectId ?? undefined);
  if (!logoAssetId) return undefined;
  return assets?.find((a) => a.id === logoAssetId)?.url ?? (uploaded ?? undefined);
}

export function StepBranding() {
  const { data: org } = useOrg();
  const s = useWizard();
  const kit = org?.brandKit;
  const brand = effectiveBrand(kit, s.brandMode, s.brand);
  const logoId = s.brandMode === "custom" && s.brand.logoAssetId ? s.brand.logoAssetId : kit?.logoAssetId;
  const logoUrl = useLogoUrl(logoId);
  const { mutate } = useAssets(s.projectId ?? undefined);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<unknown>();

  async function uploadLogo(files: File[]) {
    setUploading(true);
    setError(undefined);
    try {
      const [asset] = await uploadAssets(s.projectId!, files.slice(0, 1), { type: "LOGO", tags: "logo" });
      await mutate();
      if (asset) s.set({ brand: { ...s.brand, logoAssetId: asset.id }, logoUrl: asset.url });
    } catch (e) {
      setError(e);
    } finally {
      setUploading(false);
    }
  }

  const setBrand = (patch: BrandOverride) => s.set({ brand: { ...s.brand, ...patch } });

  function customise() {
    // Start from the brand kit so the user only changes what they want.
    if (s.brandMode !== "custom" && !Object.keys(stripEmpty(s.brand)).length) {
      const base = effectiveBrand(kit, "kit", {});
      s.set({ brandMode: "custom", brand: { primaryColor: base.primaryColor, accentColor: base.accentColor, textColor: base.textColor, fontFamily: base.fontFamily } });
    } else s.set({ brandMode: "custom" });
  }

  const color = (key: "primaryColor" | "accentColor" | "textColor", label: string) => {
    const v = s.brand[key] ?? "";
    return (
      <Field label={label} error={v && !HEX.test(v) ? "Use #RRGGBB" : undefined}>
        <div className="flex gap-2">
          <input type="color" aria-label={`${label} colour`} value={HEX.test(v) ? v : brand[key]} onChange={(e) => setBrand({ [key]: e.target.value.toUpperCase() })} className="h-10 w-12 cursor-pointer rounded border border-slate-300" />
          <Input value={v} onChange={(e) => setBrand({ [key]: e.target.value })} placeholder={brand[key]} aria-label={`${label} hex`} />
        </div>
      </Field>
    );
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_240px]">
      <div className="flex flex-col gap-6">
        <Section title="Branding">
          <div className="grid gap-3 sm:grid-cols-2">
            <Choice name="brandMode" checked={s.brandMode === "kit"} onSelect={() => s.set({ brandMode: "kit" })} title="Use brand kit" description={<>Your organisation&apos;s colours, font and logo. <Link href="/dashboard/settings" className="text-brand-700 hover:underline">Edit brand kit</Link></>} />
            <Choice name="brandMode" checked={s.brandMode === "custom"} onSelect={customise} title="Customize for this video" description="Override colours, font or logo for this video only." />
          </div>
        </Section>

        {s.brandMode === "kit" ? (
          <dl className="grid gap-3 rounded-lg bg-slate-50 p-4 text-sm sm:grid-cols-2">
            {(["primaryColor", "accentColor", "textColor"] as const).map((k) => (
              <div key={k} className="flex items-center gap-2">
                <span className="size-5 rounded border border-slate-300" style={{ background: brand[k] }} />
                <dt className="text-slate-500">{k === "primaryColor" ? "Background" : k === "accentColor" ? "Accent" : "Text"}</dt>
                <dd className="font-mono text-xs">{brand[k]}</dd>
              </div>
            ))}
            <div className="flex items-center gap-2"><dt className="text-slate-500">Font</dt><dd>{fontLabel(brand.fontFamily)}</dd></div>
            <div className="flex items-center gap-2"><dt className="text-slate-500">Logo</dt><dd>{kit?.logoAssetId ? "Brand logo" : "None (project name shown)"}</dd></div>
          </dl>
        ) : (
          <div className="flex flex-col gap-4 rounded-lg bg-slate-50 p-4">
            <div className="grid gap-4 sm:grid-cols-3">
              {color("primaryColor", "Background")}
              {color("accentColor", "Accent")}
              {color("textColor", "Text")}
            </div>
            <Field label="Font">
              <Select value={s.brand.fontFamily ?? brand.fontFamily} onChange={(e) => setBrand({ fontFamily: e.target.value })}>
                {!FONTS.some(([f]) => f === (s.brand.fontFamily ?? brand.fontFamily)) ? <option value={s.brand.fontFamily ?? brand.fontFamily}>{s.brand.fontFamily ?? brand.fontFamily}</option> : null}
                {FONTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </Select>
            </Field>
            <div className="flex flex-col gap-2">
              <p className="text-sm font-medium text-slate-700">Logo</p>
              {s.brand.logoAssetId ? (
                <div className="flex items-center gap-3 text-sm">
                  <span>Custom logo for this video</span>
                  <Button size="sm" variant="secondary" onClick={() => s.set({ brand: { ...s.brand, logoAssetId: undefined }, logoUrl: null })}>
                    {kit?.logoAssetId ? "Keep brand logo instead" : "Remove"}
                  </Button>
                </div>
              ) : (
                <p className="text-xs text-slate-500">{kit?.logoAssetId ? "Using the brand logo." : "No brand logo; the project name is shown."}</p>
              )}
              <Dropzone accept="image/png,image/webp,image/jpeg" onFiles={uploadLogo} busy={uploading} label={s.brand.logoAssetId ? "Replace logo" : "Upload a logo for this video"} hint="Transparent PNG works best" />
              <ErrorText error={error} />
            </div>
          </div>
        )}
      </div>

      <div className="aspect-[9/16] w-full overflow-hidden rounded-xl shadow-sm" style={{ background: brand.primaryColor, color: brand.textColor, fontFamily: brand.fontFamily }} aria-label="Brand preview">
        <div className="flex h-full flex-col justify-between p-5">
          <div className="self-end">
            {logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logoUrl} alt="Logo" className="h-8 object-contain" />
            ) : (
              <span className="border px-2 py-1 text-[10px] uppercase tracking-widest" style={{ borderColor: brand.accentColor, color: brand.accentColor }}>
                {logoId ? "Logo" : org?.name ?? "Your brand"}
              </span>
            )}
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-[0.3em]" style={{ color: brand.accentColor }}>Lifestyle</p>
            <div className="my-2 h-1 w-10" style={{ background: brand.accentColor }} />
            <p className="text-2xl font-bold leading-tight">Live the resort life</p>
          </div>
        </div>
      </div>
    </div>
  );
}
