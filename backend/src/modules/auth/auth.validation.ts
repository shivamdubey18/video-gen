import { z } from "zod";

export const RegisterBody = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.email().toLowerCase(),
  password: z.string().min(8).max(128),
  orgName: z.string().trim().min(1).max(120),
});
export type RegisterBody = z.infer<typeof RegisterBody>;

export const LoginBody = z.object({
  email: z.email().toLowerCase(),
  password: z.string().min(1),
});
export type LoginBody = z.infer<typeof LoginBody>;
