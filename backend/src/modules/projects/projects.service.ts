import { prisma } from "../../infrastructure/db/prisma";
import { AppError } from "../../lib/errors";
import { toSkipTake, type Pagination } from "../../shared/pagination";
import type { CreateProjectBody, UpdateProjectBody } from "./projects.validation";

export async function assertProjectInOrg(orgId: string, projectId: string) {
  const project = await prisma.project.findFirst({ where: { id: projectId, orgId } });
  if (!project) throw AppError.notFound("Project");
  return project;
}

export async function list(orgId: string, page: Pagination) {
  const where = { orgId };
  const [items, total] = await Promise.all([
    prisma.project.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      ...toSkipTake(page),
      include: { _count: { select: { assets: true, videos: true } } },
    }),
    prisma.project.count({ where }),
  ]);
  return { items, total };
}

export async function get(orgId: string, id: string) {
  const project = await prisma.project.findFirst({
    where: { id, orgId },
    include: { assets: { orderBy: { createdAt: "asc" } }, videos: { orderBy: { createdAt: "desc" }, take: 20 } },
  });
  if (!project) throw AppError.notFound("Project");
  return project;
}

export const create = (orgId: string, input: CreateProjectBody) => prisma.project.create({ data: { ...input, orgId } });

export async function update(orgId: string, id: string, input: UpdateProjectBody) {
  await assertProjectInOrg(orgId, id);
  return prisma.project.update({ where: { id }, data: input });
}

export async function remove(orgId: string, id: string) {
  await assertProjectInOrg(orgId, id);
  await prisma.project.delete({ where: { id } });
}
