import { prisma } from "../../infrastructure/db/prisma";
import { env } from "../../config/env";
import { hashPassword, verifyPassword } from "../../lib/hash";
import { signAccessToken } from "../../lib/jwt";
import { AppError } from "../../lib/errors";
import type { LoginBody, RegisterBody } from "./auth.validation";

const publicUser = (u: { id: string; email: string; name: string; role: "OWNER" | "MEMBER"; orgId: string }) => ({
  id: u.id,
  email: u.email,
  name: u.name,
  role: u.role,
  orgId: u.orgId,
});

export async function register(input: RegisterBody) {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) throw AppError.conflict("Email already registered");

  const passwordHash = await hashPassword(input.password);
  const user = await prisma.$transaction(async (tx) => {
    const org = await tx.org.create({ data: { name: input.orgName, credits: env.SIGNUP_FREE_CREDITS } });
    await tx.creditLedger.create({ data: { orgId: org.id, delta: env.SIGNUP_FREE_CREDITS, reason: "signup_bonus" } });
    return tx.user.create({ data: { email: input.email, name: input.name, passwordHash, orgId: org.id, role: "OWNER" } });
  });

  return { token: signAccessToken({ sub: user.id, orgId: user.orgId, role: user.role }), user: publicUser(user) };
}

export async function login(input: LoginBody) {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  if (!user || !(await verifyPassword(input.password, user.passwordHash))) {
    throw AppError.unauthorized("Invalid email or password");
  }
  return { token: signAccessToken({ sub: user.id, orgId: user.orgId, role: user.role }), user: publicUser(user) };
}

export async function me(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, include: { org: true } });
  if (!user) throw AppError.notFound("User");
  return { ...publicUser(user), org: { id: user.org.id, name: user.org.name, credits: user.org.credits } };
}
