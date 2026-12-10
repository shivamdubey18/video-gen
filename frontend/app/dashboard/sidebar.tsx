"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Building2, Clapperboard, CreditCard, LayoutDashboard, LayoutTemplate, Music, Palette, Sparkles, Video } from "lucide-react";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/dashboard/create", label: "Create video", icon: Sparkles },
  { href: "/dashboard/projects", label: "Projects", icon: Building2 },
  { href: "/dashboard/videos", label: "Videos", icon: Video },
  { href: "/dashboard/templates", label: "Templates", icon: LayoutTemplate },
  { href: "/dashboard/music", label: "Music", icon: Music },
  { href: "/dashboard/settings", label: "Brand kit", icon: Palette },
  { href: "/dashboard/billing", label: "Credits", icon: CreditCard },
];

export function Sidebar() {
  const pathname = usePathname();
  return (
    <aside className="hidden w-60 shrink-0 flex-col border-r border-slate-200 bg-white md:flex">
      <Link href="/dashboard" className="flex h-16 items-center gap-2 border-b border-slate-100 px-5">
        <Clapperboard className="size-5 text-brand-600" />
        <span className="font-display text-lg font-semibold">PropReel</span>
      </Link>
      <nav className="flex flex-col gap-1 p-3">
        {NAV.map(({ href, label, icon: Icon, exact }) => {
          const active = exact ? pathname === href : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium",
                active ? "bg-slate-100 text-slate-900" : "text-slate-600 hover:bg-slate-50",
              )}
            >
              <Icon className="size-4" /> {label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
