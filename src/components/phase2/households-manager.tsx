"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Download,
  FileSpreadsheet,
  Plus,
  Search,
  Upload,
  Users,
  X,
} from "lucide-react";
import {
  bulkImportHouseholdsAction,
  createHouseholdAction,
} from "@/app/actions/phase2";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import type { DemoHousehold } from "@/lib/demo/store";

interface HouseholdWithCount extends DemoHousehold {
  member_count: number;
}

interface HouseholdsManagerProps {
  households: HouseholdWithCount[];
}

export function HouseholdsManager({ households }: HouseholdsManagerProps) {
  const router = useRouter();
  const [query, setQuery] = React.useState("");
  const [wardFilter, setWardFilter] = React.useState("all");
  const [showAdd, setShowAdd] = React.useState(false);
  const [showImport, setShowImport] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [message, setMessage] = React.useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [form, setForm] = React.useState({
    head_of_family: "",
    phone: "",
    address: "",
    ward_area: "Ward 1 - Azad Nagar",
    occupation: "",
    education_summary: "",
    employment_summary: "",
    status: "active" as const,
  });

  const wards = React.useMemo(
    () => [...new Set(households.map((h) => h.ward_area))].sort(),
    [households]
  );

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return households.filter((h) => {
      if (wardFilter !== "all" && h.ward_area !== wardFilter) return false;
      if (!q) return true;
      return (
        h.household_code.toLowerCase().includes(q) ||
        h.head_of_family.toLowerCase().includes(q) ||
        h.phone.toLowerCase().includes(q) ||
        h.ward_area.toLowerCase().includes(q) ||
        h.address.toLowerCase().includes(q)
      );
    });
  }, [households, query, wardFilter]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    setLoading(true);
    const res = await createHouseholdAction(form);
    setLoading(false);

    if (!res.ok || !res.data) {
      setMessage({ type: "err", text: res.error ?? "Could not add household." });
      return;
    }

    setMessage({
      type: "ok",
      text: `Household ${res.data.household_code} registered successfully.`,
    });
    setForm({
      head_of_family: "",
      phone: "",
      address: "",
      ward_area: "Ward 1 - Azad Nagar",
      occupation: "",
      education_summary: "",
      employment_summary: "",
      status: "active",
    });
    setShowAdd(false);
    router.refresh();
  }

  function handleExportCsv() {
    const headers = [
      "household_code",
      "head_of_family",
      "phone",
      "address",
      "ward_area",
      "member_count",
      "occupation",
      "education_summary",
      "employment_summary",
      "status",
    ];
    const escape = (v: string | number | null) =>
      `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = [
      headers.join(","),
      ...filtered.map((h) =>
        [
          h.household_code,
          h.head_of_family,
          h.phone,
          h.address,
          h.ward_area,
          h.member_count,
          h.occupation,
          h.education_summary,
          h.employment_summary,
          h.status,
        ]
          .map(escape)
          .join(",")
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "nextgen-masjid-households.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleDownloadTemplate() {
    const sample = [
      "head_of_family,phone,address,ward_area,occupation,education_summary,employment_summary",
      '"Syed Anwar",+919845099881,"12 Mosque Lane","Ward 1 - Azad Nagar",Business,Graduate,"1 Self-Employed"',
      '"Naseer Ahmed",+919845099882,"45 River Road","Ward 2 - Tunga Bank",Teacher,"M.Sc B.Ed","1 Employed, 2 Students"',
    ].join("\n");
    const blob = new Blob([sample], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "households-import-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleCsvFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setMessage(null);

    const text = await file.text();
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length < 2) {
      setMessage({ type: "err", text: "CSV must include a header row and at least 1 data row." });
      return;
    }

    const parseLine = (line: string) => {
      const cells: string[] = [];
      let cur = "";
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"' && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = !inQuotes;
        } else if (ch === "," && !inQuotes) {
          cells.push(cur.trim());
          cur = "";
        } else {
          cur += ch;
        }
      }
      cells.push(cur.trim());
      return cells;
    };

    const headers = parseLine(lines[0]).map((h) => h.toLowerCase());
    const idx = (name: string) => headers.indexOf(name);

    const rows = lines.slice(1).map((line) => {
      const cols = parseLine(line);
      return {
        head_of_family: cols[idx("head_of_family")] ?? cols[0] ?? "",
        phone: cols[idx("phone")] ?? cols[1] ?? "",
        address: cols[idx("address")] ?? cols[2] ?? "",
        ward_area: cols[idx("ward_area")] ?? cols[3] ?? "Ward 1",
        occupation: cols[idx("occupation")] ?? cols[4] ?? "",
        education_summary: cols[idx("education_summary")] ?? cols[5] ?? "",
        employment_summary: cols[idx("employment_summary")] ?? cols[6] ?? "",
      };
    });

    setLoading(true);
    const res = await bulkImportHouseholdsAction(rows);
    setLoading(false);
    e.target.value = "";

    if (!res.ok || !res.data) {
      setMessage({ type: "err", text: res.error ?? "Import failed." });
      return;
    }

    setMessage({
      type: "ok",
      text: `Imported ${res.data.imported} household(s)${
        res.data.skipped > 0 ? ` (${res.data.skipped} skipped due to missing fields)` : ""
      }.`,
    });
    setShowImport(false);
    router.refresh();
  }

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-1 flex-wrap items-center gap-2 min-w-[260px]">
          <div className="relative flex-1 max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search ID, head, phone, area..."
              className="pl-9"
            />
          </div>
          <select
            value={wardFilter}
            onChange={(e) => setWardFilter(e.target.value)}
            aria-label="Filter by ward"
            className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700"
          >
            <option value="all">All Wards</option>
            {wards.map((w) => (
              <option key={w} value={w}>
                {w}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleExportCsv}>
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setShowImport((v) => !v);
              setShowAdd(false);
            }}
          >
            <Upload className="h-4 w-4" />
            Bulk Import
          </Button>
          <Button
            variant="default"
            size="sm"
            onClick={() => {
              setShowAdd((v) => !v);
              setShowImport(false);
            }}
          >
            <Plus className="h-4 w-4" />
            Add Household
          </Button>
        </div>
      </div>

      {message && (
        <div
          className={`flex items-center justify-between rounded-lg border px-4 py-2.5 text-sm ${
            message.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          <span>{message.text}</span>
          <button type="button" onClick={() => setMessage(null)} aria-label="Dismiss">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Bulk CSV Import Drawer */}
      {showImport && (
        <Card className="border-gold-500/40 bg-gold-100/20">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="h-5 w-5 text-gold-600" />
                <CardTitle className="text-base">Bulk Household CSV Import</CardTitle>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setShowImport(false)}>
                Close
              </Button>
            </div>
            <CardDescription>
              Upload a CSV matching the template columns to register households in bulk with auto-generated Household IDs.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-3">
            <Button variant="outline" size="sm" onClick={handleDownloadTemplate}>
              <Download className="h-4 w-4" />
              Download Template CSV
            </Button>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-brand-900 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-800">
              <Upload className="h-4 w-4" />
              {loading ? "Importing..." : "Choose CSV File"}
              <input
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={handleCsvFile}
                disabled={loading}
              />
            </label>
          </CardContent>
        </Card>
      )}

      {/* Add Household Form */}
      {showAdd && (
        <Card className="border-brand-700/20">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Register New Household</CardTitle>
            <CardDescription>
              A unique Household ID (e.g., HH-1004) and Head of Family member record are created automatically.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAdd} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-1">
                <Label htmlFor="hh-head">Head of Family *</Label>
                <Input
                  id="hh-head"
                  value={form.head_of_family}
                  onChange={(e) => setForm({ ...form, head_of_family: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="hh-phone">Mobile Number *</Label>
                <Input
                  id="hh-phone"
                  type="tel"
                  placeholder="+91 98450 12345"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="hh-ward">Ward / Area *</Label>
                <Input
                  id="hh-ward"
                  value={form.ward_area}
                  onChange={(e) => setForm({ ...form, ward_area: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label htmlFor="hh-address">Full Address *</Label>
                <Input
                  id="hh-address"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="hh-occ">Occupation</Label>
                <Input
                  id="hh-occ"
                  value={form.occupation}
                  onChange={(e) => setForm({ ...form, occupation: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="hh-edu">Education Summary</Label>
                <Input
                  id="hh-edu"
                  placeholder="e.g., Graduate, PU, School"
                  value={form.education_summary}
                  onChange={(e) => setForm({ ...form, education_summary: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="hh-emp">Employment Summary</Label>
                <Input
                  id="hh-emp"
                  placeholder="e.g., 2 Employed, 1 Student"
                  value={form.employment_summary}
                  onChange={(e) => setForm({ ...form, employment_summary: e.target.value })}
                />
              </div>
              <div className="flex items-end justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowAdd(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="default" disabled={loading}>
                  {loading ? "Saving..." : "Register Household"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Households Table */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-surface text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Household ID</th>
                  <th className="px-4 py-3">Head of Family</th>
                  <th className="px-4 py-3">Ward / Area</th>
                  <th className="px-4 py-3">Members</th>
                  <th className="px-4 py-3">Employment</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Manage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-500">
                      No households match your filters.
                    </td>
                  </tr>
                ) : (
                  filtered.map((h) => (
                    <tr key={h.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-brand-900">
                        {h.household_code}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-brand-900">{h.head_of_family}</div>
                        <div className="text-xs text-slate-500">{h.phone}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        <div>{h.ward_area}</div>
                        <div className="truncate max-w-[200px] text-slate-400">{h.address}</div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="brand">
                          <Users className="mr-1 h-3 w-3" />
                          {h.member_count}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {h.employment_summary ?? h.occupation ?? "—"}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={h.status === "active" ? "success" : "warning"}>
                          {h.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link href={`/dashboard/households/${h.id}`}>
                          <Button variant="outline" size="sm">
                            Family &amp; IDs
                          </Button>
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
