"use client";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { ErrorText } from "@/components/ui/misc";
import { cn } from "@/lib/utils";

export function AuthForm() {
  const router = useRouter();
  const params = useSearchParams();
  // /login?mode=register opens straight on sign-up (used by the landing page's "Start free" buttons).
  const [mode, setMode] = useState<"login" | "register">(params.get("mode") === "register" ? "register" : "login");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  // Keep submit disabled until hydrated so a pre-JS click can never fall back to a native submit.
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(undefined);
    const form = Object.fromEntries(new FormData(e.currentTarget));
    const res = await fetch(`/api/auth/${mode}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(form),
    });
    const body = await res.json().catch(() => null);
    setLoading(false);
    if (!res.ok) {
      setError(body?.error?.message ?? "Something went wrong");
      return;
    }
    router.replace(mode === "register" ? "/onboarding" : params.get("next") ?? "/dashboard");
    router.refresh();
  }

  return (
    <div className="w-full max-w-sm">
      <h2 className="font-display text-2xl font-semibold">{mode === "login" ? "Welcome back" : "Create your account"}</h2>
      <p className="mt-1 text-sm text-slate-500">
        {mode === "login" ? "Sign in to continue." : "You get free credits to make your first videos."}
      </p>

      <div className="mt-6 grid grid-cols-2 rounded-lg bg-slate-100 p-1 text-sm">
        {(["login", "register"] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            className={cn("rounded-md py-1.5 font-medium", mode === m ? "bg-white shadow-sm" : "text-slate-500")}
          >
            {m === "login" ? "Sign in" : "Sign up"}
          </button>
        ))}
      </div>

      <form method="post" onSubmit={onSubmit} className="mt-6 flex flex-col gap-4">
        {mode === "register" ? (
          <>
            <Field label="Your name">
              <Input name="name" required autoComplete="name" />
            </Field>
            <Field label="Company / agency">
              <Input name="orgName" required placeholder="Acme Realty" />
            </Field>
          </>
        ) : null}
        <Field label="Email">
          <Input name="email" type="email" required autoComplete="email" />
        </Field>
        <Field label="Password" hint={mode === "register" ? "At least 8 characters" : undefined}>
          <Input name="password" type="password" required minLength={mode === "register" ? 8 : 1} autoComplete={mode === "login" ? "current-password" : "new-password"} />
        </Field>
        <ErrorText error={error} />
        <Button type="submit" loading={loading} disabled={!ready} className="mt-2">
          {mode === "login" ? "Sign in" : "Create account"}
        </Button>
      </form>
    </div>
  );
}
