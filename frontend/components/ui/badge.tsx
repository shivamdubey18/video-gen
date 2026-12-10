import type { VideoStatus } from "@/lib/data/types";
import { cn } from "@/lib/utils";

const tones = {
  gray: "bg-slate-100 text-slate-700",
  blue: "bg-blue-50 text-blue-700",
  amber: "bg-amber-50 text-amber-700",
  green: "bg-emerald-50 text-emerald-700",
  red: "bg-red-50 text-red-700",
} as const;

export const Badge = ({ tone = "gray", children, className }: { tone?: keyof typeof tones; children: React.ReactNode; className?: string }) => (
  <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium", tones[tone], className)}>{children}</span>
);

const STATUS: Record<VideoStatus, { label: string; tone: keyof typeof tones }> = {
  DRAFT: { label: "Draft", tone: "gray" },
  SCRIPTING: { label: "Writing script…", tone: "blue" },
  SCRIPTED: { label: "Script ready", tone: "amber" },
  VOICING: { label: "Voiceover…", tone: "blue" },
  RENDERING: { label: "Rendering…", tone: "blue" },
  READY: { label: "Ready", tone: "green" },
  FAILED: { label: "Failed", tone: "red" },
};

export const StatusBadge = ({ status }: { status: VideoStatus }) => (
  <Badge tone={STATUS[status].tone}>{STATUS[status].label}</Badge>
);
