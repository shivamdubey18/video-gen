import { prisma } from "../../infrastructure/db/prisma";
import { AppError } from "../../lib/errors";
import type { UpdateBrandKitBody } from "./orgs.validation";

export async function getOrg(orgId: string) {
  const org = await prisma.org.findUnique({ where: { id: orgId } });
  if (!org) throw AppError.notFound("Org");
  return org;
}

export async function updateOrg(orgId: string, name: string) {
  return prisma.org.update({ where: { id: orgId }, data: { name } });
}

export async function updateBrandKit(orgId: string, patch: UpdateBrandKitBody) {
  const org = await getOrg(orgId);
  if (patch.logoAssetId) {
    const logo = await prisma.asset.findFirst({ where: { id: patch.logoAssetId, project: { orgId } } });
    if (!logo) throw AppError.badRequest("Logo asset not found in this org");
  }
  const brandKit = { ...(org.brandKit as Record<string, unknown>), ...patch };
  return prisma.org.update({ where: { id: orgId }, data: { brandKit } });
}
