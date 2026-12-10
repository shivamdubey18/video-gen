import Link from "next/link";
import { Film } from "lucide-react";
import type { Video } from "@/lib/data/types";
import { StatusBadge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";

export function VideoRow({ video }: { video: Video }) {
  return (
    <li>
      <Link href={`/dashboard/videos/${video.id}`} className="flex items-center gap-4 px-5 py-3 hover:bg-slate-50">
        <div className="flex size-10 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
          <Film className="size-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">
            {video.project?.name ?? "Video"} · {video.template?.name ?? ""} · {video.ratio}
          </p>
          <p className="text-xs text-slate-500">{formatDate(video.createdAt)}</p>
        </div>
        <StatusBadge status={video.status} />
      </Link>
    </li>
  );
}
