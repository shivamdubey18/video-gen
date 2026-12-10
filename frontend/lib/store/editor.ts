"use client";
import { create } from "zustand";
import type { Script, ScriptScene } from "@/lib/data/types";

type EditorState = {
  script: Script | null;
  baseVersion: number | null;
  selectedId: string | null;
  dirty: boolean;
  load: (script: Script, version: number) => void;
  select: (id: string) => void;
  updateScene: (id: string, patch: Partial<ScriptScene>) => void;
  moveScene: (id: string, dir: -1 | 1) => void;
  removeScene: (id: string) => void;
  setTitle: (title: string) => void;
  markSaved: (version: number) => void;
};

export const useEditor = create<EditorState>((set) => ({
  script: null,
  baseVersion: null,
  selectedId: null,
  dirty: false,
  load: (script, version) => set({ script, baseVersion: version, selectedId: script.scenes[0]?.id ?? null, dirty: false }),
  select: (id) => set({ selectedId: id }),
  updateScene: (id, patch) =>
    set((s) =>
      s.script
        ? { dirty: true, script: { ...s.script, scenes: s.script.scenes.map((sc) => (sc.id === id ? { ...sc, ...patch } : sc)) } }
        : s,
    ),
  moveScene: (id, dir) =>
    set((s) => {
      if (!s.script) return s;
      const scenes = [...s.script.scenes];
      const i = scenes.findIndex((x) => x.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= scenes.length) return s;
      [scenes[i], scenes[j]] = [scenes[j], scenes[i]];
      return { dirty: true, script: { ...s.script, scenes } };
    }),
  removeScene: (id) =>
    set((s) => {
      if (!s.script) return s;
      const scenes = s.script.scenes.filter((x) => x.id !== id);
      return { dirty: true, script: { ...s.script, scenes }, selectedId: scenes[0]?.id ?? null };
    }),
  setTitle: (title) => set((s) => (s.script ? { dirty: true, script: { ...s.script, title } } : s)),
  markSaved: (version) => set({ baseVersion: version, dirty: false }),
}));
