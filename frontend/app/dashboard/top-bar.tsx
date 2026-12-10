"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Coins, LogOut } from "lucide-react";
import { useMe } from "@/lib/data";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";

export function TopBar() {
  const { data: me } = useMe();
  const router = useRouter();
  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }
  return (
    <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-6">
      <p className="text-sm text-slate-500">{me?.org.name}</p>
      <div className="flex items-center gap-3">
        <ThemeToggle />
        <Link href="/dashboard/billing" className="flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-sm font-medium text-brand-700">
          <Coins className="size-4" /> {me?.org.credits ?? "–"} credits
        </Link>
        <span className="hidden text-sm text-slate-700 sm:inline">{me?.name}</span>
        <Button variant="ghost" size="sm" onClick={logout} aria-label="Sign out">
          <LogOut className="size-4" />
        </Button>
      </div>
    </header>
  );
}
