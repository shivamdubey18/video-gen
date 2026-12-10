import { Router } from "express";
import { authenticate } from "../../middleware/authenticate";
import { validate } from "../../middleware/validate";
import { UpdateBrandKitBody, UpdateOrgBody } from "./orgs.validation";
import * as controller from "./orgs.controller";

export const orgsRouter = Router();
orgsRouter.use(authenticate);
orgsRouter.get("/me", controller.getMine);
orgsRouter.patch("/me", validate({ body: UpdateOrgBody }), controller.updateMine);
orgsRouter.patch("/me/brand-kit", validate({ body: UpdateBrandKitBody }), controller.updateBrandKit);
