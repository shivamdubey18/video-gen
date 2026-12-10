"use client";
import { useState } from "react";
import type { Project } from "@/lib/data/types";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import { ErrorText } from "@/components/ui/misc";
import { fromList, toList } from "@/lib/utils";

export type ProjectInput = {
  name: string;
  location: string;
  builderName?: string;
  reraNumber?: string;
  contactPhone?: string;
  website?: string;
  details: Project["details"];
};

const opt = (v: FormDataEntryValue | null) => (typeof v === "string" && v.trim() ? v.trim() : undefined);

/** Collects the facts the story is written from. The AI only uses what is entered here. */
export function ProjectForm({
  initial,
  submitLabel,
  onSubmit,
}: {
  initial?: Partial<Project>;
  submitLabel: string;
  onSubmit: (input: ProjectInput) => Promise<void>;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>();
  const d = initial?.details;

  async function handle(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setSaving(true);
    setError(undefined);
    try {
      await onSubmit({
        name: String(f.get("name")).trim(),
        location: String(f.get("location")).trim(),
        builderName: opt(f.get("builderName")),
        reraNumber: opt(f.get("reraNumber")),
        contactPhone: opt(f.get("contactPhone")),
        website: opt(f.get("website")),
        details: {
          configurations: toList(String(f.get("configurations") ?? "")),
          priceRange: opt(f.get("priceRange")),
          amenities: toList(String(f.get("amenities") ?? "")),
          usps: toList(String(f.get("usps") ?? "")),
          nearby: toList(String(f.get("nearby") ?? "")),
          possession: opt(f.get("possession")),
          offer: opt(f.get("offer")),
          targetAudience: opt(f.get("targetAudience")),
          notes: opt(f.get("notes")),
        },
      });
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handle} className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Project name">
          <Input name="name" required defaultValue={initial?.name} placeholder="Aurum Heights" />
        </Field>
        <Field label="Location">
          <Input name="location" required defaultValue={initial?.location} placeholder="Baner, Pune" />
        </Field>
        <Field label="Builder / developer">
          <Input name="builderName" defaultValue={initial?.builderName ?? ""} />
        </Field>
        <Field label="RERA number" hint="Shown on the trust and CTA scenes">
          <Input name="reraNumber" defaultValue={initial?.reraNumber ?? ""} />
        </Field>
        <Field label="Contact phone">
          <Input name="contactPhone" defaultValue={initial?.contactPhone ?? ""} placeholder="+91 98765 43210" />
        </Field>
        <Field label="Website">
          <Input name="website" defaultValue={initial?.website ?? ""} />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Configurations" hint="One per line, e.g. 3 BHK · 1,650 sq.ft">
          <Textarea name="configurations" defaultValue={fromList(d?.configurations)} />
        </Field>
        <Field label="Amenities" hint="One per line">
          <Textarea name="amenities" defaultValue={fromList(d?.amenities)} />
        </Field>
        <Field label="Nearby / connectivity" hint="One per line, e.g. 10 min to IT Park">
          <Textarea name="nearby" defaultValue={fromList(d?.nearby)} />
        </Field>
        <Field label="Key selling points" hint="One per line">
          <Textarea name="usps" defaultValue={fromList(d?.usps)} />
        </Field>
        <Field label="Price range" hint="Leave empty to skip the price scene">
          <Input name="priceRange" defaultValue={d?.priceRange ?? ""} placeholder="₹1.85 Cr onwards" />
        </Field>
        <Field label="Launch offer">
          <Input name="offer" defaultValue={d?.offer ?? ""} />
        </Field>
        <Field label="Possession">
          <Input name="possession" defaultValue={d?.possession ?? ""} placeholder="Dec 2028" />
        </Field>
        <Field label="Target audience">
          <Input name="targetAudience" defaultValue={d?.targetAudience ?? ""} placeholder="IT professionals, young families" />
        </Field>
      </div>
      <Field label="Other notes for the story">
        <Textarea name="notes" defaultValue={d?.notes ?? ""} />
      </Field>
      <ErrorText error={error} />
      <div>
        <Button type="submit" loading={saving}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
