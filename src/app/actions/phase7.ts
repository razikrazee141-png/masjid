"use server";

import { authorize } from "@/lib/auth/guard";
import { getPrayerSchedule } from "@/lib/data/activities";
import { getFinance } from "@/lib/data/finance";
import { getCommunityCounts } from "@/lib/data/people";

export async function askMasjidAssistantAction(
  question: string
): Promise<{ reply: string; dataScope: string }> {
  const auth = await authorize("finance.access");
  if (!auth.ok) return { reply: auth.error, dataScope: "No access" };

  const q = question.trim().toLowerCase();
  const { masjidId, masjidName, masjidCode } = auth.ctx;
  const [counts, finance, prayer] = await Promise.all([
    getCommunityCounts(masjidId),
    getFinance(auth.ctx),
    getPrayerSchedule(masjidId),
  ]);

  const { donations, totalDonations } = finance;
  const pendingContrib = finance.contributions.filter((c) => c.status !== "paid");
  const pendingAmount = pendingContrib.reduce((sum, c) => sum + c.amount_inr, 0);
  const totalExpenses = finance.expenses.reduce((sum, e) => sum + e.amount_inr, 0);
  const paidSalaries = finance.totalOutflow - totalExpenses;

  let reply = "";

  if (q.includes("finance") || q.includes("income") || q.includes("expense") || q.includes("balance")) {
    const net = totalDonations - (totalExpenses + paidSalaries);
    reply =
      `Financial Summary for ${masjidName}:\n` +
      `• Total Donations: ₹${totalDonations.toLocaleString("en-IN")} (${donations.length} receipts)\n` +
      `• Total Expenses: ₹${totalExpenses.toLocaleString("en-IN")}\n` +
      `• Paid Salaries: ₹${paidSalaries.toLocaleString("en-IN")}\n` +
      `• Net Cash Position (excl. pending contributions): ₹${net.toLocaleString("en-IN")}\n` +
      `• Pending Monthly Contributions: ₹${pendingAmount.toLocaleString("en-IN")} across ${pendingContrib.length} household(s).`;
  } else if (q.includes("pending") || q.includes("contribution") || q.includes("due")) {
    const names = pendingContrib.map((c) => `  - ${c.household_code} (${c.head_of_family}): ₹${c.amount_inr}`).join("\n");
    reply =
      `Pending Monthly Contributions (${pendingContrib.length} households, ₹${pendingAmount.toLocaleString("en-IN")} total):\n` +
      (names || "  All households are paid up.") +
      `\n\nTip: Send a polite WhatsApp reminder from the template center below. Sending external messages always requires admin confirmation.`;
  } else if (q.includes("announcement") || q.includes("draft") || q.includes("jumuah") || q.includes("friday")) {
    reply = !prayer.isSet
      ? "Save your prayer and Jumu'ah times on the Prayer & events page first, then I can draft this."
      :
      `Draft Announcement — ${masjidName}:\n\n` +
      `"Assalamu Alaikum wa Rahmatullahi wa Barakatuh.\n` +
      `Dear Jamaat members, Jumu'ah Adhan will be at ${prayer.jumuah_adhan}, Khutbah by ${prayer.imam_name} at ${prayer.jumuah_khutbah}, and Jumu'ah Salah at ${prayer.jumuah_salah}.\n` +
      `Please arrive early and maintain serenity inside the Masjid.\n— ${masjidName} Management Committee"`;
  } else if (q.includes("household") || q.includes("stat") || q.includes("community") || q.includes("student")) {
    reply =
      `Privacy-Protected Community Statistics (${masjidName}):\n` +
      `• Registered Households: ${counts.households}\n` +
      `• Total Jamaat Members: ${counts.members}\n` +
      `• Active Students: ${counts.students}\n` +
      `• Job Seekers: ${counts.job_seekers}\n` +
      `• Pending Scholarship Reviews: ${counts.pending_scholarships}\n` +
      `• Pending Welfare Requests: ${counts.pending_welfare}`;
  } else {
    reply =
      `Monthly Executive Briefing — ${masjidName}:\n` +
      `• Households / Members: ${counts.households} / ${counts.members} (${counts.students} students, ${counts.job_seekers} job seekers)\n` +
      `• Donations Recorded: ₹${totalDonations.toLocaleString("en-IN")}\n` +
      `• Expenses + Paid Salaries: ₹${(totalExpenses + paidSalaries).toLocaleString("en-IN")}\n` +
      `• Pending Contributions: ₹${pendingAmount.toLocaleString("en-IN")}\n` +
      `• Open Committee Tasks: ${counts.open_tasks}\n` +
      `• Next Jumu'ah Salah: ${prayer.isSet ? `${prayer.jumuah_salah} (Imam: ${prayer.imam_name})` : "not set yet"}`;
  }

  return {
    reply,
    dataScope: `${masjidCode} · Scoped strictly to your authorized tenant`,
  };
}
