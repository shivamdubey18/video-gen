"use client";
import { useCredits } from "@/lib/data";
import { Card, CardHeader } from "@/components/ui/card";
import { PageHeader, Spinner } from "@/components/ui/misc";
import { cn, formatDate } from "@/lib/utils";

const REASONS: Record<string, string> = {
  signup_bonus: "Welcome credits",
  seed: "Starting credits",
  render: "Video render",
  render_refund: "Refund (render failed)",
};

export default function BillingPage() {
  const { data, isLoading } = useCredits();
  return (
    <>
      <PageHeader title="Credits" description="1 credit per render. Failed renders are refunded automatically." />
      {isLoading || !data ? (
        <Spinner />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
          <Card className="h-fit p-6">
            <p className="text-sm text-slate-500">Balance</p>
            <p className="mt-1 text-4xl font-semibold">{data.balance}</p>
            <p className="mt-4 text-xs text-slate-500">Buying credits is coming soon.</p>
          </Card>
          <Card>
            <CardHeader title="History" />
            <ul className="divide-y divide-slate-100 text-sm">
              {data.ledger.map((l) => (
                <li key={l.id} className="flex items-center justify-between px-5 py-3">
                  <div>
                    <p>{REASONS[l.reason] ?? l.reason}</p>
                    <p className="text-xs text-slate-500">{formatDate(l.createdAt)}</p>
                  </div>
                  <span className={cn("font-medium", l.delta > 0 ? "text-emerald-600" : "text-slate-700")}>
                    {l.delta > 0 ? "+" : ""}
                    {l.delta}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}
    </>
  );
}
