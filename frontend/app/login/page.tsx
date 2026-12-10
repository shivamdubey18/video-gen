import { Suspense } from "react";
import { Clapperboard } from "lucide-react";
import { AuthForm } from "./auth-form";
import { ThemeToggle } from "@/components/theme-toggle";

export default function LoginPage() {
  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      {/* keep-palette: the navy hero looks the same in both themes */}
      <section className="keep-palette hidden flex-col justify-between bg-ink-900 p-12 text-white lg:flex">
        <div className="flex items-center gap-2 text-brand-500">
          <Clapperboard className="size-6" />
          <span className="font-display text-xl tracking-wide">PropReel</span>
        </div>
        <div className="max-w-md">
          <h1 className="font-display text-4xl leading-tight">60-second property ads, from your project details.</h1>
          <p className="mt-4 text-slate-300">
            Add the project, upload photos, pick a template. We write the story and render the video.
          </p>
        </div>
        <p className="text-xs text-slate-500">Built for developers, brokers and real-estate marketers.</p>
      </section>
      <section className="relative flex items-center justify-center p-6">
        <ThemeToggle className="absolute right-6 top-6" />
        <Suspense>
          <AuthForm />
        </Suspense>
      </section>
    </main>
  );
}
