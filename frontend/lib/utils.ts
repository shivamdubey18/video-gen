import clsx, { type ClassValue } from "clsx";

export const cn = (...v: ClassValue[]) => clsx(v);

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

export const formatBytes = (n: number) =>
  n < 1024 * 1024 ? `${Math.round(n / 1024)} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`;

/** "a, b, c" <-> ["a","b","c"] for simple list inputs. */
export const toList = (s: string) => s.split(/\n|,/).map((x) => x.trim()).filter(Boolean);
export const fromList = (l?: string[]) => (l ?? []).join("\n");
