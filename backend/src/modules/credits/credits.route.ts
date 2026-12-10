import { Router } from "express";
import { authenticate } from "../../middleware/authenticate";
import { validate } from "../../middleware/validate";
import { CreditsQuery } from "./credits.validation";
import * as controller from "./credits.controller";

export const creditsRouter = Router();
creditsRouter.use(authenticate);
creditsRouter.get("/", validate({ query: CreditsQuery }), controller.summary);
