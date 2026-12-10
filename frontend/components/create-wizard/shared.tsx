"use client";
import { useRef, useState, type ReactNode } from "react";
import { Upload } from "lucide-react";
import { api } from "@/lib/api/client";
import type { Asset, TranscriptStatus } from "@/lib/data/types";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export const LANGUAGES = [
  ["en", "English"], ["hi", "Hindi"], ["mr", "Marathi"], ["ta", "Tamil"], ["te", "Telugu"], ["kn", "Kannada"], ["gu", "Gujarati"], ["bn", "Bengali"],
] as const;
export const languageLabel = (code: string) => LANGUAGES.find(([v]) => v === code)?.[1] ?? code;

export const RATIO_LABELS: Record<string, string> = {
  "9:16": "9:16 · Reels / Stories",
  "1:1": "1:1 · Feed",
  "16:9": "16:9 · YouTube",
};

export const FONTS = [
  ["Inter, sans-serif", "Inter"],
  ["'Bebas Neue', sans-serif", "Bebas Neue"],
  ["'Cormorant Garamond', serif", "Cormorant Garamond"],
  ["Georgia, 'Times New Roman', serif", "Georgia (serif)"],
  ["'Helvetica Neue', Arial, sans-serif", "Helvetica / Arial"],
  ["'Trebuchet MS', sans-serif", "Trebuchet"],
  ["Verdana, sans-serif", "Verdana"],
] as const;
export const fontLabel = (v?: string) => FONTS.find(([f]) => f === v)?.[1] ?? v ?? "";

export const fmtSec = (sec: number | null | undefined) =>
  sec == null ? "" : `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, "0")}`;

export function TranscriptBadge({ status }: { status: TranscriptStatus }) {
  if (status === "pending") return <Badge tone="blue">Transcribing…</Badge>;
  if (status === "done") return <Badge tone="green">Transcript ready</Badge>;
  if (status === "failed") return <Badge tone="red">Transcript failed</Badge>;
  return <Badge>No transcript</Badge>;
}

/** Uploads files as project assets (multipart `files`). */
export async function uploadAssets(projectId: string, files: File[], extra: Record<string, string> = {}) {
  const form = new FormData();
  files.forEach((f) => form.append("files", f));
  Object.entries(extra).forEach(([k, v]) => form.append(k, v));
  return api.upload<Asset[]>(`/projects/${projectId}/assets`, form);
}

/** Click-or-drop file target. */
export function Dropzone({
  accept,
  multiple,
  onFiles,
  busy,
  label,
  hint,
}: {
  accept: string;
  multiple?: boolean;
  onFiles: (files: File[]) => void | Promise<void>;
  busy?: boolean;
  label: string;
  hint?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => !busy && ref.current?.click()}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && !busy && ref.current?.click()}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        if (busy) return;
        const files = Array.from(e.dataTransfer.files);
        if (files.length) onFiles(multiple ? files : files.slice(0, 1));
      }}
      className={cn(
        "flex cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed px-4 py-5 text-center text-sm transition-colors",
        over ? "border-brand-500 bg-brand-50" : "border-slate-300 bg-slate-50 hover:border-slate-400",
        busy && "cursor-wait opacity-60",
      )}
    >
      <Upload className="size-5 text-slate-400" />
      <span className="font-medium text-slate-700">{busy ? "Uploading…" : label}</span>
      {hint ? <span className="text-xs text-slate-500">{hint}</span> : null}
      <input
        ref={ref}
        type="file"
        hidden
        accept={accept}
        multiple={multiple}
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          if (files.length) onFiles(files);
          e.target.value = "";
        }}
      />
    </div>
  );
}

/** Radio-style option card. */
export function Choice({
  checked,
  onSelect,
  title,
  description,
  icon,
  name,
}: {
  checked: boolean;
  onSelect: () => void;
  title: string;
  description?: ReactNode;
  icon?: ReactNode;
  name: string;
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm transition-colors",
        checked ? "border-brand-500 bg-brand-50" : "border-slate-200 bg-white hover:border-slate-300",
      )}
    >
      <input type="radio" name={name} checked={checked} onChange={onSelect} className="mt-0.5 accent-ink-900" />
      {icon ? <span className="mt-0.5 text-slate-500">{icon}</span> : null}
      <span className="min-w-0">
        <span className="block font-medium text-slate-900">{title}</span>
        {description ? <span className="mt-0.5 block text-xs text-slate-500">{description}</span> : null}
      </span>
    </label>
  );
}

export const Section = ({ title, description, children, action }: { title: string; description?: string; children: ReactNode; action?: ReactNode }) => (
  <section className="flex flex-col gap-3">
    <div className="flex items-end justify-between gap-3">
      <div>
        <h3 className="font-semibold text-slate-900">{title}</h3>
        {description ? <p className="mt-0.5 text-sm text-slate-500">{description}</p> : null}
      </div>
      {action}
    </div>
    {children}
  </section>
);
