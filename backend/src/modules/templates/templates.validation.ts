import { z } from "zod";

export const TemplateParams = z.object({ id: z.string().min(1) });
