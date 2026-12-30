import { ReceiptIndianRupee } from "lucide-react";
import { IconDisc, MobileCard } from "@/components/mobile/mobile-card";
import { MobileShell } from "@/components/mobile/mobile-shell";
import { Badge } from "@/components/ui/badge";
import { getMobileMember } from "@/lib/data/member";
import { formatDay, formatMonth } from "@/lib/format";

export default async function MobileDuesPage() {
  const { dues, donations } = await getMobileMember();
  const unpaid = dues.filter((d) => d.status !== "paid");
  const owed = unpaid.reduce((sum, d) => sum + d.amount_inr, 0);

  return (
    <MobileShell title="Dues and receipts">
      <div className="rounded-2xl bg-linear-to-br from-teal-800 to-teal-600 p-5 text-white shadow-[0_4px_14px_rgb(15_90_85/0.25)]">
        <p className="text-sm text-teal-50">Still to pay</p>
        <p className="mt-1 text-4xl font-bold tabular-nums">₹{owed.toLocaleString("en-IN")}</p>
        <p className="mt-1 text-sm text-teal-50">
          {owed === 0 ? "You are up to date. JazakAllah Khair." : "Please pay at the masjid office."}
        </p>
      </div>

      <h2 className="pt-1 font-bold text-slate-900">Monthly fund</h2>
      <MobileCard className="divide-y divide-slate-200 py-1">
        {dues.length === 0 && <p className="py-3 text-sm text-slate-600">No dues recorded yet.</p>}
        {dues.map((d) => (
          <div key={d.id} className="flex items-center justify-between gap-3 py-3">
            <div>
              <p className="font-semibold text-slate-900">{formatMonth(d.month_label)}</p>
              <p className="text-sm text-slate-600">
                {d.receipt_number ? `Receipt ${d.receipt_number}` : "Awaiting payment"}
              </p>
            </div>
            <div className="text-right">
              <p className="font-semibold tabular-nums">₹{d.amount_inr.toLocaleString("en-IN")}</p>
              <Badge variant={d.status === "paid" ? "success" : "warning"}>
                {d.status === "paid" ? "Paid" : "Due"}
              </Badge>
            </div>
          </div>
        ))}
      </MobileCard>

      <h2 id="receipts" className="scroll-mt-4 pt-1 font-bold text-slate-900">
        Donation receipts
      </h2>
      {donations.length === 0 ? (
        <MobileCard>
          <p className="text-sm text-slate-600">Donations from your family will appear here.</p>
        </MobileCard>
      ) : (
        donations.map((r) => (
          <MobileCard key={r.id} className="flex items-center gap-3">
            <IconDisc>
              <ReceiptIndianRupee className="h-5 w-5" />
            </IconDisc>
            <div className="min-w-0 flex-1">
              <p className="font-semibold capitalize text-slate-900">{r.category}</p>
              <p className="text-sm text-slate-600">
                {r.receipt_number}, {formatDay(r.donated_on)}
              </p>
            </div>
            <p className="font-bold tabular-nums">₹{r.amount_inr.toLocaleString("en-IN")}</p>
          </MobileCard>
        ))
      )}
    </MobileShell>
  );
}
