"use client";

import * as React from "react";
import { saved } from "@/components/layout/save-error";
import { useRouter } from "next/navigation";
import { IdCard, Printer, Search, ShieldCheck, X } from "lucide-react";
import { issueDigitalIdAction } from "@/app/actions/phase2";
import { MasjidLogo } from "@/components/brand/masjid-logo";
import { QrMatrix } from "@/components/digital-id/qr-matrix";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { DemoDigitalId, DemoHousehold, DemoHouseholdMember } from "@/lib/demo/store";

interface JamaatDirectoryProps {
  masjidName: string;
  masjidCode: string | null;
  members: DemoHouseholdMember[];
  households: DemoHousehold[];
  digitalIds: DemoDigitalId[];
}

export function JamaatDirectory({
  masjidName,
  masjidCode,
  members,
  households,
  digitalIds,
}: JamaatDirectoryProps) {
  const router = useRouter();
  const [query, setQuery] = React.useState("");
  const [empFilter, setEmpFilter] = React.useState("all");
  const [loadingId, setLoadingId] = React.useState<string | null>(null);
  const [selectedCard, setSelectedCard] = React.useState<{
    member: DemoHouseholdMember;
    household: DemoHousehold | undefined;
    card: DemoDigitalId;
  } | null>(null);

  const hhMap = React.useMemo(
    () => new Map(households.map((h) => [h.id, h])),
    [households]
  );
  const cardByMember = React.useMemo(
    () => new Map(digitalIds.map((d) => [d.member_id, d])),
    [digitalIds]
  );

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return members.filter((m) => {
      if (empFilter !== "all" && m.employment_status !== empFilter) return false;
      if (!q) return true;
      const hh = hhMap.get(m.household_id);
      return (
        m.full_name.toLowerCase().includes(q) ||
        m.member_code.toLowerCase().includes(q) ||
        (hh?.household_code.toLowerCase().includes(q) ?? false) ||
        (m.education_level?.toLowerCase().includes(q) ?? false) ||
        (m.occupation?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [members, empFilter, query, hhMap]);

  async function handleIssue(member: DemoHouseholdMember) {
    setLoadingId(member.id);
    const res = await issueDigitalIdAction(member.id);
    setLoadingId(null);
    if (saved(res) && res.data) {
      setSelectedCard({
        member,
        household: hhMap.get(member.household_id),
        card: {
          id: member.id,
          masjid_id: member.masjid_id,
          household_id: member.household_id,
          member_id: member.id,
          card_number: res.data.card_number,
          qr_token: res.data.qr_token,
          status: "active",
          issued_at: new Date().toISOString(),
        },
      });
      router.refresh();
    }
  }

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search member, ID, household..."
            className="pl-9"
          />
        </div>
        <select
          value={empFilter}
          onChange={(e) => setEmpFilter(e.target.value)}
          aria-label="Filter by status"
          className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700"
        >
          <option value="all">All Statuses</option>
          <option value="student">Students</option>
          <option value="employed">Employed</option>
          <option value="self_employed">Self-Employed</option>
          <option value="unemployed">Job Seekers / Unemployed</option>
          <option value="homemaker">Homemakers</option>
          <option value="retired">Retired</option>
        </select>
      </div>

      {/* Digital Jamaat ID Card Preview Modal */}
      {selectedCard && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-brand-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md space-y-3">
            <div className="rounded-2xl overflow-hidden shadow-2xl border border-gold-500/50 bg-white">
              <div className="islamic-pattern-dark px-5 py-4 text-white flex items-center justify-between">
                <MasjidLogo tone="light" showText={false} />
                <div className="text-right">
                  <p className="text-xs font-bold tracking-wide text-gold-400">
                    DIGITAL JAMAAT ID
                  </p>
                  <p className="text-sm font-semibold">{masjidName}</p>
                  {masjidCode && (
                    <p className="font-mono text-xs text-slate-300">{masjidCode}</p>
                  )}
                </div>
              </div>

              <div className="p-5 flex items-center gap-4">
                <div className="flex-1 space-y-2 min-w-0">
                  <div>
                    <p className="text-xs text-slate-600">
                      Member Name
                    </p>
                    <p className="text-base font-bold text-brand-900 truncate">
                      {selectedCard.member.full_name}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <p className="text-xs text-slate-600">Member ID</p>
                      <p className="font-mono font-semibold text-brand-900">
                        {selectedCard.member.member_code}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-600">Household</p>
                      <p className="font-mono font-semibold text-brand-900">
                        {selectedCard.household?.household_code ?? "—"}
                      </p>
                    </div>
                    <div className="col-span-2">
                      <p className="text-xs text-slate-600">Card Number</p>
                      <p className="font-mono font-semibold text-gold-600">
                        {selectedCard.card.card_number}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="shrink-0 flex flex-col items-center gap-1">
                  <QrMatrix value={selectedCard.card.qr_token} size={108} />
                  <span className="font-mono text-xs text-slate-400">
                    Token Verified
                  </span>
                </div>
              </div>

              <div className="border-t border-slate-100 bg-surface px-5 py-2.5 flex items-center justify-between text-xs text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                  Opaque token — no private data in QR
                </span>
                <span className="uppercase font-semibold text-emerald-700">Active</span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <Button variant="outline" size="sm" className="bg-white" onClick={() => window.print()}>
                <Printer className="h-4 w-4" />
                Print Card
              </Button>
              <Button variant="default" size="sm" onClick={() => setSelectedCard(null)}>
                <X className="h-4 w-4" />
                Close
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Members Directory Table */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-surface text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Member</th>
                  <th className="px-4 py-3">Household</th>
                  <th className="px-4 py-3">Education</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Digital ID</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((m) => {
                  const hh = hhMap.get(m.household_id);
                  const card = cardByMember.get(m.id);
                  return (
                    <tr key={m.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-brand-900">{m.full_name}</div>
                        <div className="text-xs text-slate-500 font-mono">
                          {m.member_code} · {m.relationship}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <div className="font-mono font-semibold text-brand-900">
                          {hh?.household_code ?? "—"}
                        </div>
                        <div className="text-slate-500">{hh?.ward_area ?? ""}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {m.education_level ?? "—"}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={
                            m.is_student
                              ? "brand"
                              : m.employment_status === "unemployed"
                              ? "warning"
                              : "neutral"
                          }
                          className="capitalize"
                        >
                          {m.employment_status.replace("_", " ")}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {card ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              setSelectedCard({ member: m, household: hh, card })
                            }
                          >
                            <IdCard className="h-3.5 w-3.5 text-emerald-600" />
                            View {card.card_number}
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="default"
                            disabled={loadingId === m.id}
                            onClick={() => handleIssue(m)}
                          >
                            <IdCard className="h-3.5 w-3.5" />
                            {loadingId === m.id ? "Issuing..." : "Generate ID"}
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
