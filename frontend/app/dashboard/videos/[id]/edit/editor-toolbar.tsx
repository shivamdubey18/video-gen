"use client";
import Link from "next/link";
import { ArrowLeft, Save, Sparkles } from "lucide-react";
import { useEditor } from "@/lib/store/editor";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";

export function EditorToolbar({
  videoId,
  saving,
  rendering,
  onSave,
  onRender,
}: {
  videoId: string;
  saving: boolean;
  rendering: boolean;
  onSave: () => void;
  onRender: () => void;
}) {
  const { script, dirty, baseVersion, setTitle } = useEditor();
  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b border-slate-200 bg-white px-4">
      <Link href={`/dashboard/videos/${videoId}`} aria-label="Back to video" className="rounded p-1.5 text-slate-500 hover:bg-slate-100">
        <ArrowLeft className="size-4" />
      </Link>
      <input
        value={script?.title ?? ""}
        onChange={(e) => setTitle(e.target.value)}
        maxLength={80}
        aria-label="Video title"
        className="min-w-0 flex-1 rounded px-2 py-1 font-display text-lg font-semibold hover:bg-slate-50 focus:bg-slate-50 focus:outline-none"
      />
      <ThemeToggle className="hidden md:flex" />
      <span className="hidden text-xs text-slate-500 sm:inline">{dirty ? "Unsaved changes" : `Saved · v${baseVersion}`}</span>
      <Button variant="secondary" size="sm" onClick={onSave} loading={saving} disabled={!dirty}>
        <Save className="size-4" /> Save
      </Button>
      <Button size="sm" onClick={onRender} loading={rendering}>
        <Sparkles className="size-4" /> Render · 1 credit
      </Button>
    </header>
  );
}
