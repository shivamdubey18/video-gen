import { Router } from "express";
import { authenticate } from "../../middleware/authenticate";
import { validate } from "../../middleware/validate";
import { TemplateParams } from "./templates.validation";
import * as controller from "./templates.controller";

export const templatesRouter = Router();
templatesRouter.use(authenticate);
templatesRouter.get("/", controller.list);
templatesRouter.get("/:id", validate({ params: TemplateParams }), controller.get);
