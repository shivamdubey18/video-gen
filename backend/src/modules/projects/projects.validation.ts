import { z } from "zod";

export const ProjectDetails = z.object({
  configurations: z.array(z.string().max(80)).max(10).default([]),
  priceRange: z.string().max(80).optional(),
  amenities: z.array(z.string().max(60)).max(30).default([]),
  usps: z.array(z.string().max(120)).max(10).default([]),
  nearby: z.array(z.string().max(80)).max(15).default([]),
  possession: z.string().max(60).optional(),
  offer: z.string().max(120).optional(),
  targetAudience: z.string().max(200).optional(),
  notes: z.string().max(2000).optional(),
});

export const CreateProjectBody = z.object({
  name: z.string().trim().min(1).max(120),
  location: z.string().trim().min(1).max(160),
  builderName: z.string().max(120).optional(),
  reraNumber: z.string().max(60).optional(),
  contactPhone: z.string().max(30).optional(),
  website: z.string().max(200).optional(),
  details: ProjectDetails.default(() => ProjectDetails.parse({})),
});
export type CreateProjectBody = z.infer<typeof CreateProjectBody>;

export const UpdateProjectBody = CreateProjectBody.partial();
export type UpdateProjectBody = z.infer<typeof UpdateProjectBody>;

export const IdParams = z.object({ id: z.string().min(1) });
