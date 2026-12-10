import { z } from "zod";

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a hex color like #0F172A");

export const UpdateBrandKitBody = z.object({
  primaryColor: hex.optional(),
  accentColor: hex.optional(),
  textColor: hex.optional(),
  fontFamily: z.string().max(120).optional(),
  logoAssetId: z.string().nullable().optional(),
});
export type UpdateBrandKitBody = z.infer<typeof UpdateBrandKitBody>;

export const UpdateOrgBody = z.object({ name: z.string().trim().min(1).max(120) });
