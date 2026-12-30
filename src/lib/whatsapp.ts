export function sanitizePhoneForWhatsapp(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function buildWhatsappReminderMessage(params: {
  masjidName: string;
  memberName: string;
  householdCode: string;
  fundName: string;
  monthLabel: string;
  amountInr: number;
}): string {
  const formattedAmount = `₹${params.amountInr.toLocaleString("en-IN")}`;
  return [
    `Assalamu Alaikum ${params.memberName} (${params.householdCode}),`,
    ``,
    `This is a gentle reminder from *${params.masjidName}* regarding your pending *${params.fundName}* contribution for *${params.monthLabel}*.`,
    ``,
    `Pending Amount: *${formattedAmount}*`,
    ``,
    `Kindly clear the balance at your earliest convenience. JazakAllah Khair for your continued support.`,
  ].join("\n");
}

export function buildWhatsappReminderUrl(params: {
  phone: string;
  masjidName: string;
  memberName: string;
  householdCode: string;
  fundName: string;
  monthLabel: string;
  amountInr: number;
}): string {
  const sanitized = sanitizePhoneForWhatsapp(params.phone);
  const text = encodeURIComponent(
    buildWhatsappReminderMessage({
      masjidName: params.masjidName,
      memberName: params.memberName,
      householdCode: params.householdCode,
      fundName: params.fundName,
      monthLabel: params.monthLabel,
      amountInr: params.amountInr,
    })
  );
  return `https://wa.me/${sanitized}?text=${text}`;
}

export function buildCustomWhatsappUrl(phone: string, message: string): string {
  const sanitized = sanitizePhoneForWhatsapp(phone);
  return `https://wa.me/${sanitized}?text=${encodeURIComponent(message)}`;
}

export function renderMessageTemplate(
  template: string,
  vars: {
    name?: string;
    household?: string;
    amount?: number;
    month?: string;
    masjid?: string;
    fund?: string;
  }
): string {
  return template
    .replace(/\{name\}/g, vars.name ?? "Member")
    .replace(/\{household\}/g, vars.household ?? "")
    .replace(
      /\{amount\}/g,
      vars.amount !== undefined ? `₹${vars.amount.toLocaleString("en-IN")}` : ""
    )
    .replace(/\{month\}/g, vars.month ?? "")
    .replace(/\{masjid\}/g, vars.masjid ?? "")
    .replace(/\{fund\}/g, vars.fund ?? "Monthly Fund");
}

export function getMonthlyDueTemplate(): string {
  return [
    `Assalamu Alaikum {name} ({household}),`,
    ``,
    `This is a gentle reminder from *{masjid}* regarding your pending *{fund}* contribution for *{month}*.`,
    ``,
    `Pending Amount: *{amount}*`,
    ``,
    `Kindly clear the balance at your earliest convenience. JazakAllah Khair for your continued support.`,
  ].join("\n");
}

export function getEventMessageTemplate(event?: {
  title: string;
  date: string;
  time: string;
  venue: string;
  description?: string | null;
}): string {
  if (!event) {
    return [
      `Assalamu Alaikum {name},`,
      ``,
      `You are warmly invited to an upcoming program at *{masjid}*.`,
      ``,
      `Event: [Event Title]`,
      `Date: [Date]`,
      `Time: [Time]`,
      `Venue: Masjid Hall`,
      ``,
      `Please attend with your family. JazakAllah Khair.`,
    ].join("\n");
  }
  return [
    `Assalamu Alaikum {name},`,
    ``,
    `*{masjid}* invites you to: *${event.title}*`,
    `Date: ${event.date}`,
    `Time: ${event.time}`,
    `Venue: ${event.venue}`,
    event.description ? `\n${event.description}` : "",
    ``,
    `Please attend and share with family. JazakAllah Khair.`,
  ]
    .filter((line, idx, arr) => !(line === "" && arr[idx - 1] === ""))
    .join("\n");
}

export function buildBalanceSummaryMessage(params: {
  masjidName: string;
  fundName: string;
  monthLabel: string;
  pendingItems: Array<{
    head_of_family: string;
    household_code: string;
    amount_inr: number;
  }>;
  totalPending: number;
  totalCollected: number;
}): string {
  const lines = [
    `*${params.masjidName}*`,
    `*${params.fundName} — Balance List (${params.monthLabel})*`,
    `Collected: ₹${params.totalCollected.toLocaleString("en-IN")}`,
    `Pending Balance: ₹${params.totalPending.toLocaleString("en-IN")} (${params.pendingItems.length} member(s))`,
    ``,
  ];

  if (params.pendingItems.length === 0) {
    lines.push("Alhamdulillah! All members have paid for this month.");
  } else {
    lines.push("Pending Members:");
    params.pendingItems.forEach((item, idx) => {
      lines.push(
        `${idx + 1}. ${item.head_of_family} (${item.household_code}) — ₹${item.amount_inr.toLocaleString("en-IN")}`
      );
    });
    lines.push("");
    lines.push("Kindly settle your monthly fund dues. JazakAllah Khair.");
  }

  return lines.join("\n");
}
