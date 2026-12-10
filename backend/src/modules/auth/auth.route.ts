import { Router } from "express";
import { validate } from "../../middleware/validate";
import { authenticate } from "../../middleware/authenticate";
import { LoginBody, RegisterBody } from "./auth.validation";
import * as controller from "./auth.controller";

export const authRouter = Router();
authRouter.post("/register", validate({ body: RegisterBody }), controller.register);
authRouter.post("/login", validate({ body: LoginBody }), controller.login);
authRouter.get("/me", authenticate, controller.me);
