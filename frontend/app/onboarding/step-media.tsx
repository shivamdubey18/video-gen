"use client";
import { useProject } from "@/lib/data";
import { AssetsManager } from "@/components/assets-manager";
import { Button } from "@/components/ui/button";

export function StepMedia({ projectId, onDone }: { projectId: string; onDone: () => void }) {
  const { data, mutate } = useProject(projectId);
  const count = data?.assets.filter((a) => a.type === "IMAGE" || a.type === "VIDEO").length ?? 0;
  return (
    <>
      <h2 className="mb-1 font-semibold">Upload photos</h2>
      <p className="mb-5 text-sm text-slate-500">Add 6–15 photos: exterior, amenities and interiors. Pick a tag before each upload.</p>
      <AssetsManager projectId={projectId} assets={data?.assets ?? []} onChange={() => mutate()} />
      <div className="mt-6">
        <Button onClick={onDone} disabled={count === 0}>Continue</Button>
      </div>
    </>
  );
}
