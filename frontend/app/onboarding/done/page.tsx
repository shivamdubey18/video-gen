import Link from "next/link";
import { PartyPopper } from "lucide-react";
import { Button } from "@/components/ui/button";

export default async function DonePage({ searchParams }: { searchParams: Promise<{ project?: string }> }) {
  const { project } = await searchParams;
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
      <div className="max-w-md text-center">
        <PartyPopper className="mx-auto size-10 text-brand-600" />
        <h1 className="mt-4 font-display text-3xl font-semibold">You&apos;re all set</h1>
        <p className="mt-2 text-slate-500">Open your project and click “Create video” to generate your first ad.</p>
        <Link href={project ? `/dashboard/projects/${project}` : "/dashboard"} className="mt-6 inline-block">
          <Button>Open project</Button>
        </Link>
      </div>
    </main>
  );
}
