"use client";
import { useState } from "react";
import Link from "next/link";
import { Building2, MapPin, Plus } from "lucide-react";
import { api } from "@/lib/api/client";
import { useProjects, type Project } from "@/lib/data";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { ErrorText, Spinner } from "@/components/ui/misc";
import { cn } from "@/lib/utils";
import { Section } from "./shared";
import { useWizard } from "./store";

export function StepProject() {
  const { data: projects, isLoading, mutate } = useProjects();
  const projectId = useWizard((s) => s.projectId);
  const setProject = useWizard((s) => s.setProject);
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>();

  async function createProject(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(undefined);
    try {
      const p = await api.post<Project>("/projects", {
        name: name.trim(),
        location: location.trim(),
        details: { configurations: [], amenities: [], usps: [], nearby: [] },
      });
      await mutate();
      setProject(p.id);
      setName("");
      setLocation("");
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <Section title="Pick a project" description="The video uses this project's details, photos and clips.">
        {isLoading ? (
          <Spinner />
        ) : projects?.length ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" role="radiogroup" aria-label="Project">
            {projects.map((p) => (
              <button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={projectId === p.id}
                onClick={() => setProject(p.id)}
                className={cn(
                  "rounded-lg border p-4 text-left transition-colors",
                  projectId === p.id ? "border-brand-500 bg-brand-50" : "border-slate-200 bg-white hover:border-slate-300",
                )}
              >
                <p className="flex items-center gap-2 font-medium text-slate-900"><Building2 className="size-4 text-slate-400" /> {p.name}</p>
                <p className="mt-1 flex items-center gap-1 text-xs text-slate-500"><MapPin className="size-3" /> {p.location}</p>
                {p._count ? <p className="mt-2 text-xs text-slate-500">{p._count.assets} files · {p._count.videos} videos</p> : null}
              </button>
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-500">No projects yet. Create one below.</p>
        )}
      </Section>

      <Section
        title="Or create a new project"
        description="Start with a name and location; you can add more facts later for a richer story."
        action={<Link href="/dashboard/projects?new=1" className="text-sm font-medium text-brand-700 hover:underline">Open full form</Link>}
      >
        <form onSubmit={createProject} className="grid items-end gap-3 rounded-lg bg-slate-50 p-4 sm:grid-cols-[1fr_1fr_auto]">
          <Field label="Project name">
            <Input value={name} onChange={(e) => setName(e.target.value)} required placeholder="Aurum Heights" />
          </Field>
          <Field label="Location">
            <Input value={location} onChange={(e) => setLocation(e.target.value)} required placeholder="Baner, Pune" />
          </Field>
          <Button type="submit" loading={saving} disabled={!name.trim() || !location.trim()}>
            <Plus className="size-4" /> Create
          </Button>
        </form>
        <ErrorText error={error} />
      </Section>
    </div>
  );
}
