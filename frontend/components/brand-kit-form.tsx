"use client";
import { useEffect, useRef, useState } from "react";
import { ImagePlus } from "lucide-react";
import { api } from "@/lib/api/client";
import { useOrg, useProjects, type Asset, type BrandKit } from "@/lib/data";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import { ErrorText } from "@/components/ui/misc";

const FONTS = [
  ["Georgia, 'Times New Roman', serif", "Classic serif"],
  ["'Helvetica Neue', Arial, sans-serif", "Clean sans"],
  ["'Trebuchet MS', sans-serif", "Friendly sans"],
] as const;

const DEFAULTS: Required<Omit<BrandKit, "logoAssetId">> = {
  primaryColor: "#0F172A",
  accentColor: "#C8A45D",
  textColor: "#FFFFFF",
  fontFamily: FONTS[0][0],
};

export function BrandKitForm({ onSaved, submitLabel = "Save brand kit" }: { onSaved?: () => void; submitLabel?: string }) {
  const { data: org, mutate } = useOrg();
  const { data: projects } = useProjects();
  const [kit, setKit] = useState<BrandKit>(DEFAULTS);
  const [logoUrl, setLogoUrl] = useState<string>();
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<unknown>();
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (org) setKit({ ...DEFAULTS, ...org.brandKit });
  }, [org]);

  async function uploadLogo(file?: File) {
    const projectId = projects?.[0]?.id;
    if (!file || !projectId) return;
    const form = new FormData();
    form.append("files", file);
    form.append("type", "LOGO");
    form.append("tags", "logo");
    setUploading(true);
    try {
      const [asset] = await api.upload<Asset[]>(`/projects/${projectId}/assets`, form);
      setKit((k) => ({ ...k, logoAssetId: asset.id }));
      setLogoUrl(asset.url);
    } catch (e) {
      setError(e);
    } finally {
      setUploading(false);
    }
  }

  async function save() {
    setSaving(true);
    setError(undefined);
    try {
      await api.patch("/orgs/me/brand-kit", kit);
      await mutate();
      onSaved?.();
    } catch (e) {
      setError(e);
    } finally {
      setSaving(false);
    }
  }

  const color = (key: "primaryColor" | "accentColor" | "textColor", label: string) => (
    <Field label={label}>
      <div className="flex gap-2">
        <input type="color" aria-label={label} value={kit[key] ?? DEFAULTS[key]} onChange={(e) => setKit({ ...kit, [key]: e.target.value.toUpperCase() })} className="h-10 w-12 cursor-pointer rounded border border-slate-300" />
        <Input value={kit[key] ?? ""} onChange={(e) => setKit({ ...kit, [key]: e.target.value })} pattern="#[0-9a-fA-F]{6}" />
      </div>
    </Field>
  );

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_260px]">
      <div className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-3">
          {color("primaryColor", "Background")}
          {color("accentColor", "Accent")}
          {color("textColor", "Text")}
        </div>
        <Field label="Font style">
          <Select value={kit.fontFamily} onChange={(e) => setKit({ ...kit, fontFamily: e.target.value })}>
            {FONTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </Select>
        </Field>
        <div>
          <p className="mb-1.5 text-sm font-medium text-slate-700">Logo</p>
          <input ref={fileRef} type="file" accept="image/png,image/webp,image/jpeg" hidden onChange={(e) => uploadLogo(e.target.files?.[0])} />
          <Button variant="secondary" onClick={() => fileRef.current?.click()} loading={uploading} disabled={!projects?.length}>
            <ImagePlus className="size-4" /> {kit.logoAssetId ? "Replace logo" : "Upload logo"}
          </Button>
          {!projects?.length ? <p className="mt-1 text-xs text-slate-500">Create a project first; the logo is stored with it.</p> : <p className="mt-1 text-xs text-slate-500">Transparent PNG works best.</p>}
        </div>
        <ErrorText error={error} />
        <div><Button onClick={save} loading={saving}>{submitLabel}</Button></div>
      </div>
      <BrandPreview kit={kit} logoUrl={logoUrl} name={org?.name ?? "Your brand"} />
    </div>
  );
}

function BrandPreview({ kit, logoUrl, name }: { kit: BrandKit; logoUrl?: string; name: string }) {
  return (
    <div className="aspect-[9/16] w-full overflow-hidden rounded-xl shadow-sm" style={{ background: kit.primaryColor, color: kit.textColor, fontFamily: kit.fontFamily }}>
      <div className="flex h-full flex-col justify-between p-5">
        <div className="self-end">
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logoUrl} alt="Logo" className="h-8 object-contain" />
          ) : (
            <span className="border px-2 py-1 text-[10px] uppercase tracking-widest" style={{ borderColor: kit.accentColor, color: kit.accentColor }}>{name}</span>
          )}
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-[0.3em]" style={{ color: kit.accentColor }}>Lifestyle</p>
          <div className="my-2 h-1 w-10" style={{ background: kit.accentColor }} />
          <p className="text-2xl font-bold leading-tight">Live the resort life</p>
          <p className="mt-2 border-l-4 px-2 py-1 text-xs" style={{ borderColor: kit.accentColor, background: "rgba(255,255,255,0.12)" }}>Infinity pool</p>
        </div>
      </div>
    </div>
  );
}
