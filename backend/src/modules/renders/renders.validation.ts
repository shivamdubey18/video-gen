import { z } from "zod";

export const VideoParams = z.object({ id: z.string().min(1) });
export const RenderParams = z.object({ renderId: z.string().min(1) });
