import { prisma, type Prisma } from "../../infrastructure/db/prisma";
import { AppError } from "../../lib/errors";
import { toSkipTake, type Pagination } from "../../shared/pagination";

type Tx = Prisma.TransactionClient;

/** Atomically deducts credits; throws 402 if the balance is too low. Call inside a transaction. */
export async function charge(tx: Tx, orgId: string, amount: number, reason: string, refId?: string) {
  if (amount <= 0) return;
  const { count } = await tx.org.updateMany({
    where: { id: orgId, credits: { gte: amount } },
    data: { credits: { decrement: amount } },
  });
  if (count === 0) throw AppError.paymentRequired();
  await tx.creditLedger.create({ data: { orgId, delta: -amount, reason, refId } });
}

export async function refund(orgId: string, amount: number, reason: string, refId?: string) {
  if (amount <= 0) return;
  await prisma.$transaction([
    prisma.org.update({ where: { id: orgId }, data: { credits: { increment: amount } } }),
    prisma.creditLedger.create({ data: { orgId, delta: amount, reason, refId } }),
  ]);
}

export async function summary(orgId: string, page: Pagination) {
  const [org, ledger, total] = await Promise.all([
    prisma.org.findUniqueOrThrow({ where: { id: orgId }, select: { credits: true } }),
    prisma.creditLedger.findMany({ where: { orgId }, orderBy: { createdAt: "desc" }, ...toSkipTake(page) }),
    prisma.creditLedger.count({ where: { orgId } }),
  ]);
  return { balance: org.credits, ledger, total };
}
