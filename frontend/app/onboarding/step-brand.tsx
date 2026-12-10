"use client";
import { BrandKitForm } from "@/components/brand-kit-form";

export function StepBrand({ onDone }: { onDone: () => void }) {
  return (
    <>
      <h2 className="mb-1 font-semibold">Your brand</h2>
      <p className="mb-5 text-sm text-slate-500">Colours, font and logo used in every video.</p>
      <BrandKitForm onSaved={onDone} submitLabel="Finish" />
    </>
  );
}
