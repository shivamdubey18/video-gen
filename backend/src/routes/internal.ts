import { Router } from "express";
import { internalOnly } from "../middleware/internalOnly";
import { pipelineQueue } from "../infrastructure/queue/queues";

/** Service-to-service endpoints (MCP server, ops). Protected by x-internal-key. */
export const internalRouter = Router();
internalRouter.use(internalOnly);
internalRouter.get("/queue", async (_req, res) => {
  res.json({ success: true, data: await pipelineQueue.getJobCounts() });
});
