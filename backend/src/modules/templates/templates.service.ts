import { prisma } from "../../infrastructure/db/prisma";
import { AppError } from "../../lib/errors";

export const list = () => prisma.template.findMany({ where: { active: true }, orderBy: { name: "asc" } });

export async function get(id: string) {
  const template = await prisma.template.findFirst({ where: { OR: [{ id }, { key: id }], active: true } });
  if (!template) throw AppError.notFound("Template");
  return template;
}
