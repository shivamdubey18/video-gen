import { Router } from "express";
import { authenticate } from "../../middleware/authenticate";
import { validate } from "../../middleware/validate";
import { PaginationQuery } from "../../shared/pagination";
import { CreateProjectBody, IdParams, UpdateProjectBody } from "./projects.validation";
import * as controller from "./projects.controller";

export const projectsRouter = Router();
projectsRouter.use(authenticate);
projectsRouter.get("/", validate({ query: PaginationQuery }), controller.list);
projectsRouter.post("/", validate({ body: CreateProjectBody }), controller.create);
projectsRouter.get("/:id", validate({ params: IdParams }), controller.get);
projectsRouter.patch("/:id", validate({ params: IdParams, body: UpdateProjectBody }), controller.update);
projectsRouter.delete("/:id", validate({ params: IdParams }), controller.remove);
